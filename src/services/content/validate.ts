import type { ContentPack, NoteDef, QuoteDef, ShortcutDef, TermDef } from '@/data/contentTypes';
import { LEVELS, QUOTE_CATEGORIES, TOPIC_KINDS } from '@/data/libraryTypes';

import { plainText, termKeys } from './markdown';

export type ContentValidation = { ok: true; pack: ContentPack } | { ok: false; errors: string[] };

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const HEX = /^#[0-9A-Fa-f]{6}$/;
const obj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;

/** One shortcut chord is keys joined by "+"; a sequence is chords separated by a space ("Ctrl+K Z"). */
export function parseKeys(keys: string): string[][] {
  return keys
    .trim()
    .split(/\s+/)
    .map((chord) => chord.split('+'));
}

function validKeys(keys: string): boolean {
  return parseKeys(keys).every((chord) => chord.every((k) => k.length > 0 && k.length <= 12));
}

/** Structural validation of untrusted content. Returns every problem found, or a typed pack. */
export function validateContentPack(raw: unknown): ContentValidation {
  const errors: string[] = [];
  if (!obj(raw)) return { ok: false, errors: ['Content file must be a JSON object.'] };
  const e = (msg: string) => errors.push(msg);

  if (!str(raw.id) || !SLUG.test(raw.id)) e('"id" must be a lower-case slug.');
  if (!str(raw.version)) e('"version" is required (a string).');

  if (raw.topic !== undefined) {
    const t = raw.topic;
    if (!obj(t)) e('"topic" must be an object.');
    else {
      if (!str(t.slug) || !SLUG.test(t.slug)) e('topic.slug must be a lower-case slug.');
      if (!str(t.title)) e('topic.title is required.');
      if (typeof t.tagline !== 'string') e('topic.tagline must be a string.');
      if (typeof t.glyph !== 'string' || t.glyph.length > 12) e('topic.glyph must be a short string (12 characters at most).');
      if (t.kind !== undefined && !(TOPIC_KINDS as readonly unknown[]).includes(t.kind)) e('topic.kind is invalid.');
      if (typeof t.position !== 'number') e('topic.position must be a number.');
    }
  }

  const list = (key: string): unknown[] => {
    const v = raw[key];
    if (v === undefined) return [];
    if (!Array.isArray(v)) {
      e(`"${key}" must be an array.`);
      return [];
    }
    if (v.length > 2000) e(`"${key}" has too many entries.`);
    return v;
  };

  const seen = (set: Set<string>, id: string, label: string) => {
    if (set.has(id)) e(`${label}: duplicate "${id}".`);
    set.add(id);
  };

  const notes = list('notes');
  const slugs = new Set<string>();
  notes.forEach((n, i) => {
    const w = `notes[${i}]`;
    if (!obj(n)) return e(`${w} must be an object.`);
    if (!str(n.slug) || !SLUG.test(n.slug) || n.slug.startsWith('my-')) e(`${w}: slug must be a lower-case slug not starting with "my-".`);
    else seen(slugs, n.slug, w);
    if (!str(n.title) || n.title.length > 120) e(`${w}: title is required (120 characters at most).`);
    if (!str(n.summary) || n.summary.length > 300) e(`${w}: summary is required (300 characters at most).`);
    if (!str(n.body) || n.body.length > 20000) e(`${w}: body is required (20000 characters at most).`);
    if (!(LEVELS as readonly unknown[]).includes(n.level)) e(`${w}: level must be basics, intermediate or advanced.`);
    if (!Number.isInteger(n.minutes) || (n.minutes as number) < 1 || (n.minutes as number) > 60) e(`${w}: minutes must be 1 to 60.`);
    for (const k of ['related', 'commands'] as const) {
      if (n[k] !== undefined && !(Array.isArray(n[k]) && (n[k] as unknown[]).every((x) => typeof x === 'string'))) e(`${w}: ${k} must be an array of strings.`);
    }
  });
  if (notes.length && !obj(raw.topic)) e('Notes need a "topic" in the same file.');

  list('terms').forEach((t, i) => {
    if (!obj(t) || !str(t.term) || (t.term as string).length > 80 || !str(t.definition) || (t.definition as string).length > 500) e(`terms[${i}]: needs a term (80 characters at most) and a definition (500 at most).`);
  });

  const trackSlugs = new Set<string>();
  list('tracks').forEach((t, i) => {
    const w = `tracks[${i}]`;
    if (!obj(t)) return e(`${w} must be an object.`);
    if (!str(t.slug) || !SLUG.test(t.slug)) e(`${w}: slug must be a lower-case slug.`);
    else seen(trackSlugs, t.slug, w);
    if (!str(t.title)) e(`${w}: title is required.`);
    if (typeof t.description !== 'string') e(`${w}: description must be a string.`);
    if (!Array.isArray(t.steps) || t.steps.length === 0 || !t.steps.every((x) => typeof x === 'string')) e(`${w}: steps must be a non-empty array of note slugs.`);
    else if (new Set(t.steps).size !== t.steps.length) e(`${w}: a note appears twice in steps.`);
  });
  if (raw.tracks !== undefined && !obj(raw.topic)) e('Tracks need a "topic" in the same file.');

  const sc = new Set<string>();
  list('shortcuts').forEach((s, i) => {
    const w = `shortcuts[${i}]`;
    if (!obj(s)) return e(`${w} must be an object.`);
    for (const k of ['app', 'group', 'action', 'win', 'mac']) if (!str(s[k])) e(`${w}: "${k}" is required.`);
    if (str(s.app) && str(s.action)) seen(sc, `${s.app}::${s.action}`, w);
    for (const k of ['win', 'mac', 'linux'] as const) {
      if (s[k] !== undefined && (!str(s[k]) || !validKeys(s[k] as string))) e(`${w}: "${k}" keys look wrong ("${String(s[k])}").`);
    }
  });

  const bookSlugs = new Set<string>();
  list('books').forEach((b, i) => {
    const w = `books[${i}]`;
    if (!obj(b)) return e(`${w} must be an object.`);
    if (!str(b.slug) || !SLUG.test(b.slug)) e(`${w}: slug must be a lower-case slug.`);
    else seen(bookSlugs, b.slug, w);
    for (const k of ['title', 'author', 'category', 'oneLine', 'audience', 'apply']) if (!str(b[k])) e(`${w}: "${k}" is required.`);
    if (!str(b.cover) || !HEX.test(b.cover)) e(`${w}: cover must be a #RRGGBB colour.`);
    if (!Array.isArray(b.keyIdeas) || b.keyIdeas.length < 3 || b.keyIdeas.length > 8 || !b.keyIdeas.every((x) => str(x))) e(`${w}: keyIdeas must be 3 to 8 non-empty strings.`);
  });

  const quoteKeys = new Set<string>();
  list('quotes').forEach((q, i) => {
    const w = `quotes[${i}]`;
    if (!obj(q)) return e(`${w} must be an object.`);
    if (!str(q.key) || !SLUG.test(q.key)) e(`${w}: key must be a lower-case slug.`);
    else seen(quoteKeys, q.key, w);
    if (!str(q.text) || (q.text as string).length > 400) e(`${w}: text is required (400 characters at most).`);
    if (!str(q.author)) e(`${w}: author is required.`);
    if (q.source !== undefined && typeof q.source !== 'string') e(`${w}: source must be a string.`);
    if (!(QUOTE_CATEGORIES as readonly unknown[]).includes(q.category)) e(`${w}: category must be one of ${QUOTE_CATEGORIES.join(', ')}.`);
  });

  return errors.length ? { ok: false, errors } : { ok: true, pack: raw as unknown as ContentPack };
}

// ---------- authoring quality (enforced by the tests on built-in content, not at runtime) ----------

const words = (s: string) => (s.match(/\S+/g) ?? []).length;

/** What a built-in note must look like so every note is plain, skimmable and complete. */
export function noteQualityIssues(n: NoteDef): string[] {
  const issues: string[] = [];
  const w = `note "${n.slug}"`;
  if (!/^## Why it matters$/m.test(n.body)) issues.push(`${w}: missing "## Why it matters".`);
  if (!/^## How it works$/m.test(n.body)) issues.push(`${w}: missing "## How it works".`);
  if (!/^> Common mistake: /m.test(n.body)) issues.push(`${w}: missing a "> Common mistake:" margin note.`);
  if (!/^## (Example|Try it|In practice)/m.test(n.body) && !/^```/m.test(n.body)) issues.push(`${w}: needs an example section or a code block.`);
  const count = words(plainText(n.body));
  if (count < 120) issues.push(`${w}: only ${count} words (minimum 120).`);
  if (count > 800) issues.push(`${w}: ${count} words (maximum 800); split it.`);
  if (n.summary.length < 25) issues.push(`${w}: summary is too short to be a sentence.`);
  if (!/[.!?]$/.test(n.summary.trim())) issues.push(`${w}: summary should end with a full stop.`);
  const expected = Math.max(1, Math.round(count / 200));
  if (Math.abs(n.minutes - expected) > 2) issues.push(`${w}: minutes is ${n.minutes} but ${count} words reads in about ${expected}.`);
  if (/\b(utilize|leverage|synergy|delve|cutting-edge|game-changer)\b/i.test(n.body)) issues.push(`${w}: uses jargon-y filler words.`);
  return issues;
}

export function termQualityIssues(t: TermDef): string[] {
  const issues: string[] = [];
  if (t.definition.length < 20) issues.push(`term "${t.term}": definition too short.`);
  if (!/[.!?]$/.test(t.definition.trim())) issues.push(`term "${t.term}": definition should end with a full stop.`);
  return issues;
}

export function quoteQualityIssues(q: QuoteDef): string[] {
  const issues: string[] = [];
  if (!q.source || q.source.trim().length < 3) issues.push(`quote "${q.key}": needs a source (work and year) so the attribution can be checked.`);
  return issues;
}

export function shortcutKeysOk(s: ShortcutDef): boolean {
  return validKeys(s.win) && validKeys(s.mac) && (s.linux === undefined || validKeys(s.linux));
}

/**
 * Cross-file checks over the whole built-in content set: unique keys, and every reference resolves.
 * `commandRefs` is the set of "Pack::Title" strings of the built-in command packs.
 */
export function contentSetIssues(packs: ContentPack[], commandRefs: Set<string>): string[] {
  const issues: string[] = [];
  const noteSlugs = new Set<string>();
  const termSet = new Set<string>();
  const trackSlugs = new Set<string>();
  const dup = (set: Set<string>, id: string, label: string, file: string) => {
    if (set.has(id)) issues.push(`${file}: duplicate ${label} "${id}" across files.`);
    set.add(id);
  };
  for (const p of packs) {
    for (const n of p.notes ?? []) dup(noteSlugs, n.slug, 'note slug', p.id);
    for (const t of p.terms ?? []) dup(termSet, t.term.toLowerCase(), 'term', p.id);
    for (const t of p.tracks ?? []) dup(trackSlugs, t.slug, 'track slug', p.id);
  }
  for (const p of packs) {
    for (const n of p.notes ?? []) {
      for (const r of n.related ?? []) if (!noteSlugs.has(r)) issues.push(`note "${n.slug}": related "${r}" does not exist.`);
      if ((n.related ?? []).includes(n.slug)) issues.push(`note "${n.slug}": relates to itself.`);
      for (const c of n.commands ?? []) if (!commandRefs.has(c)) issues.push(`note "${n.slug}": command "${c}" does not exist.`);
      for (const k of termKeys(n.body)) if (!termSet.has(k)) issues.push(`note "${n.slug}": glossary term "${k}" is not defined.`);
    }
    for (const t of p.tracks ?? []) for (const s of t.steps) if (!noteSlugs.has(s)) issues.push(`track "${t.slug}": step "${s}" does not exist.`);
  }
  return issues;
}


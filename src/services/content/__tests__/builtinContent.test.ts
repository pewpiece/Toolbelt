import fs from 'fs';
import path from 'path';

import { createRepos } from '@/data';
import type { ContentPack } from '@/data/contentTypes';
import { createTestDb } from '@/db/testing';
import { bookInk } from '@/features/settings/tokens';
import { seedBuiltinPacks } from '@/services/packs/builtin';
import { contrast } from '@/test/contrast';

import { BUILTIN_CONTENT } from '../../../../assets/content';
import { BUILTIN_PACKS } from '../../../../assets/packs';
import { seedContent } from '../seed';
import { contentSetIssues, noteQualityIssues, quoteQualityIssues, shortcutKeysOk, termQualityIssues, validateContentPack } from '../validate';

const DIR = path.join(__dirname, '../../../../assets/content');
const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).sort();
const packs = files.map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) as ContentPack);

const commandRefs = new Set<string>();
for (const p of BUILTIN_PACKS as { name: string; items: { title: string }[] }[]) for (const i of p.items) commandRefs.add(`${p.name}::${i.title}`);

const all = <K extends keyof ContentPack>(key: K) => packs.flatMap((p) => (p[key] as unknown[] | undefined) ?? []);

describe('built-in content files', () => {
  it('are all listed in assets/content/index.ts', () => {
    expect(BUILTIN_CONTENT).toHaveLength(files.length);
    expect((BUILTIN_CONTENT as { id: string }[]).map((p) => p.id).sort()).toEqual(packs.map((p) => p.id).sort());
  });

  it.each(files)('%s is structurally valid', (file) => {
    const raw = JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8'));
    const v = validateContentPack(raw);
    if (!v.ok) throw new Error(`${file}:\n${v.errors.join('\n')}`);
    expect(v.pack.id).toBe(file.replace(/\.json$/, ''));
  });

  it('every note follows the note anatomy and reads plainly', () => {
    const issues = (all('notes') as ContentPack['notes'] & object[]).flatMap((n) => noteQualityIssues(n));
    expect(issues).toEqual([]);
  });

  it('every glossary term has a real definition', () => {
    expect((all('terms') as { term: string; definition: string }[]).flatMap(termQualityIssues)).toEqual([]);
  });

  it('every quote names its source so the attribution can be checked, and none repeats', () => {
    const quotes = all('quotes') as { key: string; text: string; author: string; source?: string; category: string }[];
    expect(quotes.flatMap((q) => quoteQualityIssues(q as never))).toEqual([]);
    expect(new Set(quotes.map((q) => q.text.toLowerCase())).size).toBe(quotes.length);
  });

  it('all references resolve: related notes, track steps, commands and glossary terms', () => {
    expect(contentSetIssues(packs, commandRefs)).toEqual([]);
  });

  it('book covers keep 4.5:1 contrast with the cover ink, and every shortcut has valid keys', () => {
    for (const b of all('books') as { slug: string; cover: string }[]) expect({ slug: b.slug, ok: contrast(bookInk, b.cover) >= 4.5 }).toEqual({ slug: b.slug, ok: true });
    for (const s of all('shortcuts') as never[]) expect(shortcutKeysOk(s)).toBe(true);
  });

  it('every note belongs to a learning track, and every topic spans the levels', () => {
    const inTrack = new Set((all('tracks') as { steps: string[] }[]).flatMap((t) => t.steps));
    const notes = all('notes') as { slug: string; level: string }[];
    expect(notes.filter((n) => !inTrack.has(n.slug)).map((n) => n.slug)).toEqual([]);
    for (const p of packs.filter((x) => x.notes?.length)) {
      const levels = new Set(p.notes!.map((n) => n.level));
      expect({ topic: p.topic!.slug, levels: [...levels].sort() }).toEqual({ topic: p.topic!.slug, levels: ['advanced', 'basics', 'intermediate'] });
    }
  });

  it('has the planned amount of wave-1 content', () => {
    const counts = {
      notes: all('notes').length,
      terms: all('terms').length,
      tracks: all('tracks').length,
      shortcuts: all('shortcuts').length,
      books: all('books').length,
      quotes: all('quotes').length,
    };
    expect(counts.notes).toBeGreaterThanOrEqual(55);
    expect(counts.terms).toBeGreaterThanOrEqual(70);
    expect(counts.tracks).toBeGreaterThanOrEqual(5);
    expect(counts.shortcuts).toBeGreaterThanOrEqual(60);
    expect(counts.books).toBeGreaterThanOrEqual(55);
    expect(counts.quotes).toBeGreaterThanOrEqual(125);
  });

  it('installs into a real database with every track step linked, and is searchable', () => {
    const repos = createRepos(createTestDb());
    seedBuiltinPacks(repos, BUILTIN_PACKS);
    const result = seedContent(repos, BUILTIN_CONTENT);
    expect(result).toMatchObject({ invalid: [], missingSteps: [] });
    expect(result.applied.sort()).toEqual(packs.map((p) => p.id).sort());
    expect(repos.library.noteCount()).toBe(all('notes').length);
    for (const t of repos.library.tracks()) expect(repos.library.trackSteps(t.id)).toHaveLength(t.total);
    expect(repos.search.all('overfitting').library.some((h) => h.kind === 'note')).toBe(true);
    expect(repos.search.all('lovelace').library.some((h) => h.kind === 'quote')).toBe(true);
  });
});

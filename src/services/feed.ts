import type { Repos } from '@/data';
import type { Book, Note, Quote, Shortcut, Topic } from '@/data/libraryTypes';
import type { Collection, Item } from '@/data/types';

/** Local calendar day, "2026-12-28". Everything "of the day" is keyed on this, so it is stable all day. */
export function dayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** FNV-1a, 32 bit. Small, fast, and the same everywhere. */
export function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** The same element for the same day and salt; different salts give independent picks. */
export function pickDaily<T>(list: readonly T[], salt: string, date: Date): T | null {
  if (list.length === 0) return null;
  return list[hash(`${dayKey(date)}|${salt}`) % list.length];
}

/** Deterministic shuffle (mulberry32 seeded from `seed`); returns a new array. */
export function seededShuffle<T>(list: readonly T[], seed: string): T[] {
  let a = hash(seed) || 1;
  const rand = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function greeting(d: Date): { eyebrow: string; title: string } {
  const day = d.toLocaleDateString('en-GB', { weekday: 'long' });
  const h = d.getHours();
  const part = h < 5 ? 'night' : h < 12 ? 'morning' : h < 18 ? 'afternoon' : h < 22 ? 'evening' : 'night';
  return { eyebrow: `${day} ${part}`, title: 'What shall we\nlearn today?' };
}

export type Tip =
  | { kind: 'item'; item: Item; pack: string }
  | { kind: 'note'; note: Note };

export type ExploreCard =
  | { kind: 'item'; item: Item }
  | { kind: 'note'; note: Note }
  | { kind: 'shortcut'; shortcut: Shortcut }
  | { kind: 'book'; book: Book }
  | { kind: 'quote'; quote: Quote };

export interface FeedData {
  greeting: { eyebrow: string; title: string };
  tip: Tip | null;
  continueLearning: ReturnType<Repos['library']['inProgressTracks']>[number] | null;
  startTrack: ReturnType<Repos['library']['tracks']>[number] | null;
  topics: Topic[];
  pinned: Item[];
  quote: Quote | null;
  books: Book[];
  quickWins: ExploreCard[];
  collections: Collection[];
  shortcutOfTheDay: Shortcut | null;
}

/** Everything the Feed shows above the endless stream, computed from local data only. */
export function buildFeed(repos: Repos, date: Date): FeedData {
  const lib = repos.library;
  const commands = repos.items.list({}, 5000).filter((i) => i.description && i.source !== 'user');
  const notes = lib.allNotes().filter((n) => n.source === 'builtin');

  // Tip of the day alternates between a command and a note, by day, so the Feed does not feel repetitive.
  const preferNote = hash(dayKey(date)) % 2 === 0;
  const tipNote = pickDaily(notes, 'tip-note', date);
  const tipItem = pickDaily(commands, 'tip-item', date);
  let tip: Tip | null = null;
  if (preferNote && tipNote) tip = { kind: 'note', note: tipNote };
  else if (tipItem) tip = { kind: 'item', item: tipItem, pack: packName(repos, tipItem) };
  else if (tipNote) tip = { kind: 'note', note: tipNote };

  const progress = lib.inProgressTracks();
  const startTrack = progress.length ? null : (lib.tracks().find((t) => t.done === 0 && t.total > 0) ?? null);

  const quote = pickDaily(repos.reference.quotes(), 'quote', date);
  const books = repos.reference.books().slice(0, 10);
  const shortcutOfTheDay = pickDaily(repos.reference.allShortcuts(), 'shortcut', date);

  return {
    greeting: greeting(date),
    tip,
    continueLearning: progress[0] ?? null,
    startTrack,
    topics: lib.topics(),
    pinned: repos.items.pinned().slice(0, 10),
    quote,
    books,
    quickWins: quickWins(repos, date, 5),
    collections: repos.collections.list().slice(0, 10),
    shortcutOfTheDay,
  };
}

function packName(repos: Repos, item: Item): string {
  return item.packId === null ? '' : (repos.packs.get(item.packId)?.name ?? '');
}

/** A few mixed entries, reshuffled every day. */
export function quickWins(repos: Repos, date: Date, count: number): ExploreCard[] {
  return exploreCards(repos, exploreIds(repos, date).slice(0, count));
}

export interface ExploreRef {
  kind: ExploreCard['kind'];
  id: number;
}

/** All entries in today's shuffled order. Cheap (ids only); cards are loaded a page at a time. */
export function exploreIds(repos: Repos, date: Date): ExploreRef[] {
  const refs: ExploreRef[] = [];
  for (const i of repos.items.list({}, 5000)) if (i.source !== 'user') refs.push({ kind: 'item', id: i.id });
  for (const n of repos.library.allNotes()) refs.push({ kind: 'note', id: n.id });
  for (const s of repos.reference.allShortcuts()) refs.push({ kind: 'shortcut', id: s.id });
  for (const b of repos.reference.books()) refs.push({ kind: 'book', id: b.id });
  for (const q of repos.reference.quotes()) refs.push({ kind: 'quote', id: q.id });
  return seededShuffle(refs, `explore|${dayKey(date)}`);
}

export function exploreCards(repos: Repos, refs: ExploreRef[]): ExploreCard[] {
  const out: ExploreCard[] = [];
  const shortcuts = new Map(repos.reference.allShortcuts().map((s) => [s.id, s]));
  for (const r of refs) {
    if (r.kind === 'item') {
      const item = repos.items.get(r.id);
      if (item) out.push({ kind: 'item', item });
    } else if (r.kind === 'note') {
      const note = repos.library.noteById(r.id);
      if (note) out.push({ kind: 'note', note });
    } else if (r.kind === 'shortcut') {
      const shortcut = shortcuts.get(r.id);
      if (shortcut) out.push({ kind: 'shortcut', shortcut });
    } else if (r.kind === 'book') {
      const book = repos.reference.bookById(r.id);
      if (book) out.push({ kind: 'book', book });
    } else {
      const quote = repos.reference.quoteById(r.id);
      if (quote) out.push({ kind: 'quote', quote });
    }
  }
  return out;
}

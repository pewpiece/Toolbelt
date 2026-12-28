import { createRepos } from '@/data';
import { createTestDb } from '@/db/testing';
import { aiPack, readingPack, shortcutPack } from '@/test/contentFixture';

import { buildFeed, dayKey, exploreCards, exploreIds, greeting, hash, pickDaily, quickWins, seededShuffle } from '../feed';

const at = (iso: string) => new Date(iso);

describe('daily helpers', () => {
  it('formats the local day and greets by time of day', () => {
    expect(dayKey(new Date(2026, 11, 28, 23, 59))).toBe('2026-12-28');
    expect(dayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(greeting(new Date(2026, 11, 28, 9)).eyebrow).toBe('Monday morning');
    expect(greeting(new Date(2026, 11, 28, 14)).eyebrow).toBe('Monday afternoon');
    expect(greeting(new Date(2026, 11, 28, 19)).eyebrow).toBe('Monday evening');
    expect(greeting(new Date(2026, 11, 28, 23)).eyebrow).toBe('Monday night');
    expect(greeting(new Date(2026, 11, 28, 2)).eyebrow).toBe('Monday night');
  });

  it('picks the same element all day and (almost always) a different one on another day', () => {
    const list = Array.from({ length: 50 }, (_, i) => i);
    const morning = pickDaily(list, 's', new Date(2026, 5, 1, 7));
    expect(pickDaily(list, 's', new Date(2026, 5, 1, 22))).toBe(morning);
    const days = new Set(Array.from({ length: 14 }, (_, d) => pickDaily(list, 's', new Date(2026, 5, 1 + d))));
    expect(days.size).toBeGreaterThan(8);
    expect(pickDaily([], 's', new Date())).toBeNull();
    expect(pickDaily(list, 'a', new Date(2026, 5, 1))).not.toBeNull();
  });

  it('hashes consistently and shuffles deterministically without losing or repeating items', () => {
    expect(hash('abc')).toBe(hash('abc'));
    expect(hash('abc')).not.toBe(hash('abd'));
    const list = Array.from({ length: 30 }, (_, i) => i);
    const a = seededShuffle(list, 'seed');
    expect(a).toEqual(seededShuffle(list, 'seed'));
    expect(a).not.toEqual(seededShuffle(list, 'other'));
    expect([...a].sort((x, y) => x - y)).toEqual(list);
    expect(list[0]).toBe(0); // input untouched
  });
});

function populated() {
  const repos = createRepos(createTestDb());
  repos.packs.apply(
    { name: 'Git', category: 'Daily dev work', version: '1', pinned: true, items: [{ title: 'Stash', body: 'git stash', description: 'Save work' }, { title: 'Reset', body: 'git reset', description: 'Undo' }] },
    { source: 'builtin' },
  );
  for (const p of [aiPack(), shortcutPack, readingPack]) repos.content.apply(p);
  return repos;
}

describe('buildFeed', () => {
  it('assembles every section from local data', () => {
    const repos = populated();
    const feed = buildFeed(repos, at('2026-12-28T20:00:00'));
    expect(feed.greeting.title).toContain('learn today');
    expect(feed.tip).not.toBeNull();
    expect(feed.topics.map((t) => t.slug)).toEqual(['ai', 'shortcuts', 'books']);
    expect(feed.pinned.map((i) => i.title).sort()).toEqual(['Reset', 'Stash']);
    expect(feed.quote).not.toBeNull();
    expect(feed.books).toHaveLength(1);
    expect(feed.shortcutOfTheDay).not.toBeNull();
    expect(feed.quickWins.length).toBeGreaterThan(0);
    expect(feed.continueLearning).toBeNull();
    expect(feed.startTrack).toMatchObject({ slug: 'ai-from-zero' });
  });

  it('is stable within a day', () => {
    const repos = populated();
    const a = buildFeed(repos, new Date(2026, 11, 28, 8));
    const b = buildFeed(repos, new Date(2026, 11, 28, 21));
    expect(a.tip).toEqual(b.tip);
    expect(a.quote).toEqual(b.quote);
    expect(a.quickWins).toEqual(b.quickWins);
  });

  it('offers to continue a track once one is started, instead of suggesting a new one', () => {
    const repos = populated();
    repos.library.setProgress(repos.library.noteBySlug('what-is-ai')!.id, 0.3);
    const feed = buildFeed(repos, new Date(2026, 11, 28, 9));
    expect(feed.continueLearning).toMatchObject({ track: { slug: 'ai-from-zero' }, next: { slug: 'what-is-ai' } });
    expect(feed.startTrack).toBeNull();
  });

  it('copes with an empty library', () => {
    const feed = buildFeed(createRepos(createTestDb()), new Date(2026, 11, 28));
    expect(feed).toMatchObject({ tip: null, quote: null, continueLearning: null, startTrack: null, shortcutOfTheDay: null, topics: [], pinned: [], books: [], quickWins: [] });
  });

  it('never uses the reader\'s own commands as the tip of the day', () => {
    const repos = createRepos(createTestDb());
    repos.items.create({ title: 'Mine', body: 'echo', description: 'private' });
    expect(buildFeed(repos, new Date(2026, 11, 28)).tip).toBeNull();
  });
});

describe('explore stream', () => {
  it('lists every built-in entry once, reshuffled per day, and loads cards by page', () => {
    const repos = populated();
    const today = exploreIds(repos, new Date(2026, 11, 28));
    const kinds = today.map((r) => r.kind);
    expect(today).toHaveLength(2 /*commands*/ + 3 /*notes*/ + 4 /*shortcuts*/ + 1 /*book*/ + 2 /*quotes*/);
    expect(new Set(today.map((r) => `${r.kind}:${r.id}`)).size).toBe(today.length);
    expect(new Set(kinds)).toEqual(new Set(['item', 'note', 'shortcut', 'book', 'quote']));
    expect(exploreIds(repos, new Date(2026, 11, 28, 23))).toEqual(today);
    expect(exploreIds(repos, new Date(2026, 11, 29))).not.toEqual(today);

    const page = exploreCards(repos, today.slice(0, 5));
    expect(page).toHaveLength(5);
    expect(quickWins(repos, new Date(2026, 11, 28), 3)).toHaveLength(3);
  });

  it('skips entries deleted since the list was made', () => {
    const repos = populated();
    const refs = exploreIds(repos, new Date(2026, 11, 28));
    const note = repos.library.noteBySlug('transformers')!;
    repos.content.apply(aiPack('2', { notes: aiPack().notes!.slice(0, 2), tracks: [] }));
    expect(exploreCards(repos, refs).some((c) => c.kind === 'note' && c.note.id === note.id)).toBe(false);
  });
});

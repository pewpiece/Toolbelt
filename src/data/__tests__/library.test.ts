import { createRepos } from '..';
import { keysFor } from '../referenceRepo';
import { createTestDb } from '@/db/testing';
import { aiPack, readingPack, shortcutPack } from '@/test/contentFixture';

function setup() {
  let t = 10_000;
  const repos = createRepos(createTestDb(), () => ++t);
  return repos;
}

describe('content apply', () => {
  it('installs topic, notes, terms and tracks', () => {
    const r = setup();
    const res = r.content.apply(aiPack());
    expect(res).toMatchObject({ notes: { added: 3, updated: 0, removed: 0 }, terms: 2, tracks: 1, missingSteps: [] });
    expect(r.library.topics()).toEqual([expect.objectContaining({ slug: 'ai', title: 'AI', kind: 'notes', count: 3 })]);
    expect(r.library.notesByTopic('ai').map((n) => n.slug)).toEqual(['what-is-ai', 'neural-networks', 'transformers']);
    expect(r.library.notesByTopic('ai', 'advanced').map((n) => n.slug)).toEqual(['transformers']);
    expect(r.library.noteBySlug('transformers')).toMatchObject({ fastMoving: true, level: 'advanced', readMinutes: 8, source: 'builtin' });
    expect(r.library.term('WEIGHT')?.definition).toMatch(/adjusts/);
    expect(r.library.term('nonsense')).toBeNull();
  });

  it('is idempotent and keeps ids, so progress, bookmarks and notes survive an update', () => {
    const r = setup();
    r.content.apply(aiPack());
    const note = r.library.noteBySlug('neural-networks')!;
    r.library.setProgress(note.id, 0.5);
    r.saved.toggleBookmark('note', note.id);
    r.saved.addNote('note', note.id, 'my thought');

    const pack = aiPack('2');
    pack.notes![1] = { ...pack.notes![1], title: 'Neural networks, explained', summary: 'New summary.' };
    const res = r.content.apply(pack);
    expect(res.notes).toMatchObject({ added: 0, updated: 3, removed: 0 });
    const after = r.library.noteBySlug('neural-networks')!;
    expect(after.id).toBe(note.id);
    expect(after.title).toBe('Neural networks, explained');
    expect(r.library.progress(note.id)).toMatchObject({ status: 'reading', percent: 0.5 });
    expect(r.saved.isBookmarked('note', note.id)).toBe(true);
    expect(r.saved.notesFor('note', note.id)).toHaveLength(1);
  });

  it('removes notes that left the file, with their steps, progress and bookmarks', () => {
    const r = setup();
    r.content.apply(aiPack());
    const gone = r.library.noteBySlug('transformers')!;
    r.library.setDone(gone.id, true);
    r.saved.toggleBookmark('note', gone.id);

    const pack = aiPack('2');
    pack.notes = pack.notes!.slice(0, 2);
    pack.tracks = [{ ...pack.tracks![0], steps: ['what-is-ai', 'neural-networks'] }];
    const res = r.content.apply(pack);
    expect(res.notes.removed).toBe(1);
    expect(r.library.noteBySlug('transformers')).toBeNull();
    expect(r.library.progress(gone.id).status).toBe('new');
    expect(r.saved.saved('note')).toEqual([]);
    expect(r.library.trackSteps(r.library.track('ai-from-zero')!.id)).toHaveLength(2);
  });

  it('never touches the reader\'s own notes, even when a file is applied or shrinks', () => {
    const r = setup();
    r.content.apply(aiPack());
    const mine = r.library.createUserNote({ title: 'My study plan', body: 'Read one note a day.' });
    r.content.apply(aiPack('2', { notes: [], tracks: [] }));
    expect(r.library.noteBySlug(mine.slug)).toMatchObject({ title: 'My study plan', source: 'user' });
    expect(r.library.userNotes()).toHaveLength(1);
  });

  it('reports track steps whose note does not exist', () => {
    const r = setup();
    const res = r.content.apply(aiPack('1', { tracks: [{ slug: 't', title: 'T', description: '', steps: ['what-is-ai', 'ghost'] }] }));
    expect(res.missingSteps).toEqual(['t: ghost']);
  });
});

describe('tracks and progress', () => {
  it('counts done steps, finds the next step and lists tracks in progress', () => {
    const r = setup();
    r.content.apply(aiPack());
    const track = r.library.track('ai-from-zero')!;
    expect(track).toMatchObject({ total: 3, done: 0 });
    expect(r.library.inProgressTracks()).toEqual([]);
    expect(r.library.nextStep(track.id)).toMatchObject({ slug: 'what-is-ai', status: 'new' });

    const first = r.library.noteBySlug('what-is-ai')!;
    r.library.setProgress(first.id, 0.4);
    expect(r.library.inProgressTracks()[0]).toMatchObject({ track: { slug: 'ai-from-zero', done: 0 }, next: { slug: 'what-is-ai', status: 'reading' } });

    r.library.setDone(first.id, true);
    expect(r.library.track('ai-from-zero')!.done).toBe(1);
    expect(r.library.nextStep(track.id)).toMatchObject({ slug: 'neural-networks' });
    expect(r.library.trackSteps(track.id).map((s) => s.status)).toEqual(['done', 'new', 'new']);

    for (const s of ['neural-networks', 'transformers']) r.library.setDone(r.library.noteBySlug(s)!.id, true);
    expect(r.library.nextStep(track.id)).toBeNull();
    expect(r.library.inProgressTracks()).toEqual([]);
  });

  it('progress only moves forward, and a finished note stays finished unless unmarked', () => {
    const r = setup();
    r.content.apply(aiPack());
    const n = r.library.noteBySlug('what-is-ai')!;
    r.library.setProgress(n.id, 0.6);
    r.library.setProgress(n.id, 0.2);
    expect(r.library.progress(n.id).percent).toBe(0.6);
    r.library.setProgress(n.id, 5);
    expect(r.library.progress(n.id).percent).toBe(1);
    r.library.setDone(n.id, true);
    r.library.setProgress(n.id, 0.1);
    expect(r.library.progress(n.id)).toEqual({ status: 'done', percent: 1 });
    r.library.setDone(n.id, false);
    expect(r.library.progress(n.id)).toEqual({ status: 'new', percent: 0 });
  });

  it('finds the tracks a note is in and the step after it', () => {
    const r = setup();
    r.content.apply(aiPack());
    const [first, middle, last] = ['what-is-ai', 'neural-networks', 'transformers'].map((s) => r.library.noteBySlug(s)!);
    expect(r.library.tracksContaining(first.id)).toMatchObject([{ track: { slug: 'ai-from-zero' }, position: 1, next: { slug: 'neural-networks' } }]);
    expect(r.library.tracksContaining(middle.id)[0]).toMatchObject({ position: 2, next: { slug: 'transformers' } });
    expect(r.library.tracksContaining(last.id)[0]).toMatchObject({ position: 3, next: null });
    expect(r.library.tracksContaining(r.library.createUserNote({ title: 'T', body: 'b' }).id)).toEqual([]);
  });

  it('lists recently opened notes newest first', () => {
    const r = setup();
    r.content.apply(aiPack());
    r.library.setProgress(r.library.noteBySlug('what-is-ai')!.id, 0.2);
    r.library.setProgress(r.library.noteBySlug('transformers')!.id, 0.2);
    expect(r.library.recentNotes().map((n) => n.slug)).toEqual(['transformers', 'what-is-ai']);
  });
});

describe('links between notes and commands', () => {
  it('resolves commands a note points at and the reverse', () => {
    const r = setup();
    r.packs.apply({ name: 'Git', category: 'Daily dev work', version: '1', items: [{ title: 'Stash', body: 'git stash', description: 'Save work' }] }, { source: 'builtin' });
    r.content.apply(aiPack());
    const note = r.library.noteBySlug('neural-networks')!;
    expect(r.library.commandsFor(note).map((i) => i.title)).toEqual(['Stash']);
    const stash = r.items.list()[0];
    expect(r.library.notesForItem(stash).map((n) => n.slug)).toEqual(['neural-networks']);
    expect(r.library.notesForItem({ packId: null, title: 'x' })).toEqual([]);
    expect(r.library.commandsFor({ ...note, commands: ['Nope::Missing'] })).toEqual([]);
  });

  it('looks things up by id (used by search results)', () => {
    const r = setup();
    r.content.apply(aiPack());
    r.content.apply(shortcutPack);
    const term = r.library.term('token')!;
    expect(r.library.termById(term.id)?.definition).toMatch(/piece of text/);
    expect(r.library.termById(9999)).toBeNull();
    const sc = r.reference.allShortcuts()[0];
    expect(r.reference.shortcutById(sc.id)?.action).toBe('Command palette');
    expect(r.reference.shortcutById(9999)).toBeNull();
    const a = r.saved.addNote('note', r.library.noteBySlug('what-is-ai')!.id, 'hi');
    expect(r.saved.annotation(a.id)).toMatchObject({ targetType: 'note', body: 'hi' });
    expect(r.saved.annotation(9999)).toBeNull();
  });

  it('resolves related notes', () => {
    const r = setup();
    r.content.apply(aiPack());
    expect(r.library.relatedNotes(r.library.noteBySlug('what-is-ai')!).map((n) => n.slug)).toEqual(['neural-networks']);
  });
});

describe('shortcuts, books and quotes', () => {
  it('groups shortcuts by app and group and picks keys per OS', () => {
    const r = setup();
    r.content.apply(shortcutPack);
    expect(r.reference.shortcutApps()).toEqual([
      { app: 'VS Code', count: 3, groups: ['Essentials', 'Editing'] },
      { app: 'Browser', count: 1, groups: ['Tabs'] },
    ]);
    expect(r.reference.shortcutsFor('VS Code', 'Editing').map((s) => s.action)).toEqual(['Move line up']);
    const [palette, open] = r.reference.shortcutsFor('VS Code', 'Essentials');
    expect(keysFor(palette, 'windows')).toBe('Ctrl+Shift+P');
    expect(keysFor(palette, 'mac')).toBe('Cmd+Shift+P');
    expect(keysFor(palette, 'linux')).toBe('Ctrl+Shift+P'); // falls back to the Windows keys
    expect(keysFor(open, 'linux')).toBe('Ctrl+P');
    expect(r.library.topics()[0]).toMatchObject({ slug: 'shortcuts', kind: 'shortcuts', count: 4 });
  });

  it('stores books with parsed key ideas and quotes by category', () => {
    const r = setup();
    r.content.apply(readingPack);
    expect(r.reference.bookBySlug('deep-work')).toMatchObject({ author: 'Cal Newport', keyIdeas: ['Schedule focus blocks', 'Cut shallow work', 'Rest on purpose'] });
    expect(r.reference.books()).toHaveLength(1);
    expect(r.reference.quotes('tech').map((q) => q.author)).toEqual(['Ada Lovelace']);
    expect(r.reference.quoteCategories()).toEqual([{ category: 'craft', count: 1 }, { category: 'tech', count: 1 }]);
    expect(r.reference.quoteCount()).toBe(2);
    expect(r.reference.quoteById(r.reference.quotes()[0].id)?.key).toBe('lovelace-loom');
  });

  it('removes shortcuts, books and quotes that left the file', () => {
    const r = setup();
    r.content.apply(shortcutPack);
    r.content.apply({ ...shortcutPack, version: '2', shortcuts: shortcutPack.shortcuts!.slice(0, 1) });
    expect(r.reference.allShortcuts()).toHaveLength(1);
    r.content.apply(readingPack);
    r.content.apply({ ...readingPack, version: '2', books: [], quotes: [readingPack.quotes![0]] });
    expect(r.reference.books()).toEqual([]);
    expect(r.reference.quotes()).toHaveLength(1);
  });
});

describe('saved things and the reader\'s own notes', () => {
  it('toggles bookmarks and lists them newest first with titles', () => {
    const r = setup();
    r.content.apply(aiPack());
    r.content.apply(readingPack);
    const n = r.library.noteBySlug('what-is-ai')!;
    const q = r.reference.quotes()[0];
    expect(r.saved.toggleBookmark('note', n.id)).toBe(true);
    expect(r.saved.toggleBookmark('quote', q.id)).toBe(true);
    expect(r.saved.saved().map((s) => [s.type, s.title.slice(0, 12)])).toEqual([['quote', 'The Analytic'], ['note', 'What is AI?']]);
    expect(r.saved.saved('note')).toHaveLength(1);
    expect(r.saved.toggleBookmark('note', n.id)).toBe(false);
    expect(r.saved.saved('note')).toEqual([]);
  });

  it('adds, edits and removes notes on things, with validation', () => {
    const r = setup();
    r.content.apply(aiPack());
    const n = r.library.noteBySlug('what-is-ai')!;
    expect(() => r.saved.addNote('note', n.id, '   ')).toThrow(/Write something/);
    const added = r.saved.addNote('note', n.id, '  remember this  ');
    expect(added.body).toBe('remember this');
    expect(r.saved.updateNote(added.id, 'changed').body).toBe('changed');
    expect(r.saved.allAnnotations()[0]).toMatchObject({ body: 'changed', targetTitle: 'What is AI?' });
    r.saved.removeNote(added.id);
    expect(r.saved.notesFor('note', n.id)).toEqual([]);
    expect(() => r.saved.updateNote(999, 'x')).toThrow(/not found/);
  });

  it('writes, edits and deletes standalone notes, only ever the reader\'s own', () => {
    const r = setup();
    r.content.apply(aiPack());
    expect(() => r.library.createUserNote({ title: ' ', body: 'x' })).toThrow(/Title is required/);
    expect(() => r.library.createUserNote({ title: 'T', body: '' })).toThrow(/Write something/);
    const mine = r.library.createUserNote({ title: 'Plan', body: 'one two three' });
    expect(mine).toMatchObject({ source: 'user', topic: 'mine', readMinutes: 1 });
    expect(r.library.updateUserNote(mine.id, { title: 'Plan v2', body: 'changed' }).title).toBe('Plan v2');
    const builtin = r.library.noteBySlug('what-is-ai')!;
    expect(() => r.library.updateUserNote(builtin.id, { title: 'hacked', body: 'x' })).toThrow(/not found/);
    r.library.deleteUserNote(builtin.id); // must not delete built-in notes
    expect(r.library.noteBySlug('what-is-ai')).not.toBeNull();
    r.library.deleteUserNote(mine.id);
    expect(r.library.userNotes()).toEqual([]);
  });

  it('prunes bookmarks and notes whose target disappeared', () => {
    const r = setup();
    const cmd = r.items.create({ title: 'Mine', body: 'echo' });
    r.saved.toggleBookmark('item', cmd.id);
    r.saved.addNote('item', cmd.id, 'about this');
    r.items.remove(cmd.id);
    r.saved.pruneOrphans();
    expect(r.saved.saved()).toEqual([]);
    expect(r.saved.allAnnotations()).toEqual([]);
  });
});

describe('unified search', () => {
  it('finds notes, terms, shortcuts, books, quotes and the reader\'s own notes, plus commands', () => {
    const r = setup();
    r.content.apply(aiPack());
    r.content.apply(shortcutPack);
    r.content.apply(readingPack);
    r.items.create({ title: 'Stash changes', body: 'git stash', description: 'attention to detail' });
    r.saved.addNote('note', r.library.noteBySlug('what-is-ai')!.id, 'attention is the key idea');

    const kinds = (q: string) => r.search.all(q).library.map((h) => h.kind).sort();
    expect(kinds('transform')).toEqual(['note']);
    expect(kinds('attention')).toEqual(expect.arrayContaining(['note', 'user_note']));
    expect(kinds('weight')).toEqual(expect.arrayContaining(['term']));
    expect(kinds('palette')).toEqual(['shortcut']);
    expect(kinds('newport')).toEqual(['book']);
    expect(kinds('jacquard')).toEqual(['quote']);
    expect(r.search.all('attention').items.map((i) => i.title)).toEqual(['Stash changes']);

    const hit = r.search.all('jacquard').library[0];
    expect(hit).toMatchObject({ title: 'Ada Lovelace' });
    expect(hit.snippet).toMatch(/Jacquard/);
  });

  it('ranks title matches first, stays in sync after updates, and survives hostile input', () => {
    const r = setup();
    r.content.apply(aiPack());
    expect(r.search.all('neural').library[0]).toMatchObject({ kind: 'note', title: 'Neural networks' });
    const pack = aiPack('2');
    pack.notes![1] = { ...pack.notes![1], title: 'Deep learning', summary: 'Stacked layers.' };
    r.content.apply(pack);
    expect(r.search.all('neural').library.filter((h) => h.kind === 'note' && h.title === 'Neural networks')).toEqual([]);
    expect(r.search.all('stacked').library[0].title).toBe('Deep learning');
    for (const q of ['"', 'AND', 'a*', '(', 'NEAR(', '-', '', '   ']) expect(() => r.search.all(q)).not.toThrow();
    expect(r.search.all('')).toEqual({ items: [], library: [] });
  });
});

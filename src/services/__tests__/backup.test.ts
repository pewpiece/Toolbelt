import { createRepos } from '@/data';
import { createTestDb } from '@/db/testing';
import { aiPack, readingPack } from '@/test/contentFixture';

import { BackupError, backupFileName, createBackupJson, describeRestore, parseBackup, restoreBackup } from '../backup';

function populated() {
  const repos = createRepos(createTestDb());
  repos.packs.apply(
    {
      name: 'Git',
      category: 'Daily dev work',
      version: '3',
      pinned: true,
      items: [
        { title: 'Stash', body: 'git stash', description: 'Save work', type: 'command', language: 'bash', tags: ['git'] },
        { title: 'Reset', body: 'git reset --soft HEAD~1', description: 'Undo', type: 'command' },
      ],
    },
    { source: 'builtin' },
  );
  const mine = repos.items.create({ title: 'Mine', body: 'echo {{x}}', description: 'd', tags: ['personal', 'x'], language: 'bash' });
  repos.items.setPinned(mine.id, true);
  repos.items.recordCopy(mine.id);
  repos.items.recordCopy(mine.id);
  const c = repos.collections.create('Exam');
  repos.collections.addItem(c.id, mine.id);
  repos.collections.addItem(c.id, repos.items.list({ category: 'Daily dev work' })[0].id);
  return repos;
}

describe('backup export', () => {
  it('produces versioned JSON with packs, items, tags and collections', () => {
    const json = createBackupJson(populated());
    const data = JSON.parse(json);
    expect(data).toMatchObject({ app: 'devcheat', formatVersion: 2 });
    expect(data.packs).toHaveLength(1);
    expect(data.items).toHaveLength(3);
    expect(data.collections).toEqual([expect.objectContaining({ name: 'Exam', itemIds: expect.any(Array) })]);
    const mine = data.items.find((i: { title: string }) => i.title === 'Mine');
    expect(mine).toMatchObject({ pinned: true, useCount: 2, source: 'user', packName: null, tags: ['personal', 'x'] });
    expect(backupFileName(new Date('2026-10-08T10:00:00Z'))).toBe('devcheat-backup-2026-10-08.json');
  });
});

describe('backup restore', () => {
  it('round-trips into an empty database (replace) preserving pins, usage, tags and collections', () => {
    const src = populated();
    const json = createBackupJson(src);
    const dest = createRepos(createTestDb());
    const summary = restoreBackup(dest, json, 'replace');
    expect(summary).toMatchObject({ itemsAdded: 3, itemsSkipped: 0, packsAdded: 1, collectionsAdded: 1 });

    const mine = dest.items.search('mine')[0];
    expect(mine).toMatchObject({ pinned: true, useCount: 2, tags: ['personal', 'x'], source: 'user' });
    expect(dest.items.list({ category: 'Daily dev work' }).map((i) => [i.title, i.source, i.pinned])).toEqual([
      ['Reset', 'builtin', true],
      ['Stash', 'builtin', true],
    ]);
    const [c] = dest.collections.list();
    expect(dest.collections.items(c.id).map((i) => i.title).sort()).toEqual(['Mine', 'Reset']);
    // search index was rebuilt by the triggers
    expect(dest.items.search('stash')).toHaveLength(1);
    expect(dest.items.search('personal')).toHaveLength(1);
    expect(dest.packs.findByName('Git')).toMatchObject({ version: '3', pinnedDefault: true });
  });

  it('replace wipes existing data', () => {
    const src = populated();
    const dest = createRepos(createTestDb());
    dest.items.create({ title: 'Old', body: 'old' });
    dest.collections.create('Gone');
    restoreBackup(dest, createBackupJson(src), 'replace');
    expect(dest.items.search('old')).toEqual([]);
    expect(dest.collections.list().map((c) => c.name)).toEqual(['Exam']);
  });

  it('merge keeps device data and skips duplicates; importing twice adds nothing', () => {
    const src = populated();
    const json = createBackupJson(src);
    const dest = createRepos(createTestDb());
    const keep = dest.items.create({ title: 'Device only', body: 'keep me' });
    const first = restoreBackup(dest, json, 'merge');
    expect(first.itemsAdded).toBe(3);
    const second = restoreBackup(dest, json, 'merge');
    expect(second).toMatchObject({ itemsAdded: 0, itemsSkipped: 3, packsAdded: 0, collectionsAdded: 0 });
    expect(dest.items.get(keep.id)?.body).toBe('keep me');
    expect(dest.items.list({}, 100000).length).toBe(4);
    expect(dest.collections.list()).toHaveLength(1);
    expect(dest.collections.list()[0].itemCount).toBe(2);
    expect(describeRestore(second)).toContain('3 already present');
  });

  it('merge never changes the pin state or usage of items already on the device', () => {
    const src = populated();
    const json = createBackupJson(src);
    const dest = createRepos(createTestDb());
    restoreBackup(dest, json, 'merge');
    const stash = dest.items.search('stash')[0];
    dest.items.setPinned(stash.id, false);
    restoreBackup(dest, json, 'merge');
    expect(dest.items.get(stash.id)!.pinned).toBe(false);
  });

  it('is atomic: a failure part-way leaves the database unchanged', () => {
    const dest = createRepos(createTestDb());
    dest.items.create({ title: 'Existing', body: 'x' });
    const data = JSON.parse(createBackupJson(populated()));
    // Passing an invalid FK-bearing structure through the repo directly: collection references are tolerated,
    // so force a failure with a constraint violation instead (type check constraint).
    data.items[0].type = 'bogus';
    expect(() => dest.backup.importAll(data, 'replace')).toThrow();
    expect(dest.items.list().map((i) => i.title)).toEqual(['Existing']);
  });
});

describe('parseBackup validation', () => {
  const good = () => JSON.parse(createBackupJson(populated()));

  it.each([
    ['empty file', '', /empty/],
    ['not JSON', 'hello', /not a valid JSON/],
    ['wrong app', JSON.stringify({ app: 'other', formatVersion: 1 }), /not a DevCheat backup/],
    ['future version', JSON.stringify({ app: 'devcheat', formatVersion: 3 }), /Unsupported backup version/],
    ['missing arrays', JSON.stringify({ app: 'devcheat', formatVersion: 1 }), /missing packs, items or collections/],
    ['array root', '[]', /not a DevCheat backup/],
  ])('rejects %s', (_label, text, message) => {
    expect(() => parseBackup(text)).toThrow(BackupError);
    expect(() => parseBackup(text)).toThrow(message);
  });

  it('rejects malformed items with a pointed message', () => {
    const d = good();
    d.items[1].title = '';
    expect(() => parseBackup(JSON.stringify(d))).toThrow(/items\[1\] needs a title/);
    const e = good();
    e.items[0].type = 'note';
    expect(() => parseBackup(JSON.stringify(e))).toThrow(/unknown type "note"/);
    const f = good();
    f.items[0].createdAt = 'yesterday';
    expect(() => parseBackup(JSON.stringify(f))).toThrow(/Invalid "createdAt"/);
  });

  it('cleans tags and tolerates missing optional fields', () => {
    const d = good();
    d.items[0].tags = ['OK', 5, '#ok', 'x'.repeat(100)];
    delete d.items[0].description;
    delete d.items[0].lastUsedAt;
    const parsed = parseBackup(JSON.stringify(d));
    expect(parsed.items[0].tags).toEqual(['ok']);
    expect(parsed.items[0].description).toBe('');
    expect(parsed.items[0].lastUsedAt).toBeNull();
  });

  it('turns pack items whose pack is missing from the file into user items', () => {
    const d = good();
    d.packs = [];
    const dest = createRepos(createTestDb());
    restoreBackup(dest, JSON.stringify(d), 'replace');
    expect(dest.items.list().every((i) => i.source === 'user' && i.packId === null)).toBe(true);
  });
});

describe('backup of library data (format 2)', () => {
  function withLibrary() {
    const repos = populated();
    repos.content.apply(aiPack());
    repos.content.apply(readingPack);
    const note = repos.library.noteBySlug('neural-networks')!;
    repos.library.setProgress(note.id, 0.5);
    repos.library.setDone(repos.library.noteBySlug('what-is-ai')!.id, true);
    repos.saved.toggleBookmark('note', note.id);
    repos.saved.toggleBookmark('quote', repos.reference.quotes()[0].id);
    repos.saved.addNote('note', note.id, 'my annotation');
    const mine = repos.library.createUserNote({ title: 'Study plan', body: 'Read one note a day.' });
    repos.saved.toggleBookmark('item', repos.items.search('mine')[0].id);
    return { repos, note, mine };
  }

  it('exports the reader\'s own notes, annotations, bookmarks and progress by stable keys, not ids', () => {
    const { repos, mine } = withLibrary();
    const data = JSON.parse(createBackupJson(repos));
    expect(data.userNotes).toEqual([expect.objectContaining({ slug: mine.slug, title: 'Study plan' })]);
    expect(data.annotations).toEqual([expect.objectContaining({ type: 'note', key: 'neural-networks', body: 'my annotation' })]);
    expect(data.bookmarks.map((b: { type: string; key: string }) => `${b.type}:${b.key}`).sort()).toEqual([
      expect.stringMatching(/^item:::Mine::\d+$/),
      'note:neural-networks',
      'quote:lovelace-loom',
    ]);
    expect(data.progress.map((p: { noteSlug: string; status: string }) => `${p.noteSlug}:${p.status}`).sort()).toEqual(['neural-networks:reading', 'what-is-ai:done']);
    // built-in notes, books and quotes ship with the app and are not duplicated in backups
    expect(JSON.stringify(data)).not.toContain('Jacquard loom');
  });

  it('restores all of it onto a fresh install with the same built-in content', () => {
    const { repos, mine } = withLibrary();
    const json = createBackupJson(repos);
    const dest = createRepos(createTestDb());
    dest.content.apply(aiPack());
    dest.content.apply(readingPack);
    const summary = restoreBackup(dest, json, 'replace');
    expect(summary).toMatchObject({ notesAdded: 1, bookmarksAdded: 3 });
    expect(dest.library.noteBySlug(mine.slug)).toMatchObject({ title: 'Study plan', source: 'user' });
    const note = dest.library.noteBySlug('neural-networks')!;
    expect(dest.saved.isBookmarked('note', note.id)).toBe(true);
    expect(dest.saved.notesFor('note', note.id).map((n) => n.body)).toEqual(['my annotation']);
    expect(dest.library.progress(note.id)).toMatchObject({ status: 'reading', percent: 0.5 });
    expect(dest.library.progress(dest.library.noteBySlug('what-is-ai')!.id).status).toBe('done');
    expect(dest.saved.saved('item')).toHaveLength(1);
    expect(describeRestore(summary)).toContain('1 of your notes');
  });

  it('replace wipes the reader\'s old library data but keeps built-in content', () => {
    const { repos } = withLibrary();
    const json = createBackupJson(repos);
    const dest = createRepos(createTestDb());
    dest.content.apply(aiPack());
    dest.library.createUserNote({ title: 'Old', body: 'old note' });
    dest.saved.toggleBookmark('note', dest.library.noteBySlug('transformers')!.id);
    restoreBackup(dest, json, 'replace');
    expect(dest.library.userNotes().map((n) => n.title)).toEqual(['Study plan']);
    expect(dest.saved.saved('note').map((s) => s.title)).toEqual(['Neural networks']);
    expect(dest.library.noteBySlug('transformers')).not.toBeNull();
  });

  it('merge never undoes progress already on the device and does not duplicate notes or annotations', () => {
    const { repos } = withLibrary();
    const json = createBackupJson(repos);
    const dest = createRepos(createTestDb());
    dest.content.apply(aiPack());
    dest.library.setDone(dest.library.noteBySlug('neural-networks')!.id, true);
    restoreBackup(dest, json, 'merge');
    restoreBackup(dest, json, 'merge');
    expect(dest.library.progress(dest.library.noteBySlug('neural-networks')!.id).status).toBe('done');
    expect(dest.library.userNotes()).toHaveLength(1);
    expect(dest.saved.allAnnotations()).toHaveLength(1);
    expect(dest.saved.saved('note')).toHaveLength(1);
  });

  it('still reads a v1.0 backup (format 1, no library data)', () => {
    const repos = populated();
    const v1 = JSON.parse(createBackupJson(repos));
    v1.formatVersion = 1;
    for (const k of ['userNotes', 'annotations', 'bookmarks', 'progress']) delete v1[k];
    const dest = createRepos(createTestDb());
    expect(restoreBackup(dest, JSON.stringify(v1), 'replace')).toMatchObject({ itemsAdded: 3, notesAdded: 0, bookmarksAdded: 0 });
  });

  it('rejects malformed library sections with a pointed message', () => {
    const data = JSON.parse(createBackupJson(populated()));
    expect(() => parseBackup(JSON.stringify({ ...data, bookmarks: [{ type: 'planet', key: 'x', createdAt: 1 }] }))).toThrow(/bookmarks\[0\] has an unknown type/);
    expect(() => parseBackup(JSON.stringify({ ...data, progress: [{ noteSlug: 'a', status: 'maybe', percent: 0, updatedAt: 1 }] }))).toThrow(/progress\[0\] has an unknown status/);
    expect(() => parseBackup(JSON.stringify({ ...data, userNotes: 'nope' }))).toThrow(/"userNotes" must be a list/);
  });
});

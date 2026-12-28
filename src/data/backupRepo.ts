import { eq, sql } from 'drizzle-orm';

import { bookmarks, books, collectionItems, collections, itemTags, items, noteProgress, notes, packs, quotes, tags, userNotes } from '@/db/schema';
import type { AppDb } from '@/db/types';

import type { Clock } from './itemsRepo';
import type { TargetType } from './libraryTypes';
import type { ItemSource, ItemType } from './types';

export interface BackupPack {
  name: string;
  category: string;
  sourceUrl: string | null;
  version: string;
  pinnedDefault: boolean;
  installedAt: number;
}

export interface BackupItem {
  id: number;
  title: string;
  body: string;
  description: string;
  type: ItemType;
  language: string | null;
  source: ItemSource;
  packName: string | null;
  pinned: boolean;
  useCount: number;
  lastUsedAt: number | null;
  createdAt: number;
  updatedAt: number;
  tags: string[];
}

export interface BackupCollection {
  name: string;
  createdAt: number;
  itemIds: number[];
}

/** A standalone note the reader wrote (built-in notes are never exported: they ship with the app). */
export interface BackupUserNote {
  slug: string;
  title: string;
  body: string;
  readMinutes: number;
  createdAt: number;
  updatedAt: number;
}

/** Points at a thing by a stable key, never a database id: note slug, book slug, quote key, or item key. */
export interface BackupRef {
  type: TargetType;
  key: string;
}

export interface BackupAnnotation extends BackupRef {
  body: string;
  createdAt: number;
  updatedAt: number;
}

export interface BackupBookmark extends BackupRef {
  createdAt: number;
}

export interface BackupProgress {
  noteSlug: string;
  status: 'reading' | 'done';
  percent: number;
  updatedAt: number;
}

export interface BackupFile {
  app: 'devcheat';
  /** 1 = commands only (v1.0). 2 adds the library data below. */
  formatVersion: 1 | 2;
  exportedAt: string;
  packs: BackupPack[];
  items: BackupItem[];
  collections: BackupCollection[];
  userNotes?: BackupUserNote[];
  annotations?: BackupAnnotation[];
  bookmarks?: BackupBookmark[];
  progress?: BackupProgress[];
}

/** Stable key of a command: pack items by pack and title, the reader's own by title and creation time. */
export function itemKey(packName: string | null, title: string, createdAt: number): string {
  return packName ? `${packName}::${title}` : `::${title}::${createdAt}`;
}

export type ImportMode = 'merge' | 'replace';

export interface BackupImportSummary {
  mode: ImportMode;
  packsAdded: number;
  itemsAdded: number;
  itemsSkipped: number;
  collectionsAdded: number;
  notesAdded: number;
  bookmarksAdded: number;
}

export function createBackupRepo(db: AppDb, now: Clock = Date.now) {
  function tagsByItem(): Map<number, string[]> {
    const rows = db
      .select({ itemId: itemTags.itemId, name: tags.name })
      .from(itemTags)
      .innerJoin(tags, eq(tags.id, itemTags.tagId))
      .orderBy(tags.name)
      .all();
    const map = new Map<number, string[]>();
    for (const r of rows) map.set(r.itemId, [...(map.get(r.itemId) ?? []), r.name]);
    return map;
  }

  return {
    exportAll(): BackupFile {
      const packRows = db.select().from(packs).orderBy(packs.id).all();
      const packName = new Map(packRows.map((p) => [p.id, p.name]));
      const tagMap = tagsByItem();
      const itemRows = db.select().from(items).orderBy(items.id).all();
      const members = db.select().from(collectionItems).all();
      const itemKeys = new Map(itemRows.map((i) => [i.id, itemKey(i.packId === null ? null : (packName.get(i.packId) ?? null), i.title, i.createdAt)]));
      const keyOf = (type: TargetType, id: number): string | null => {
        if (type === 'note') return db.select({ k: notes.slug }).from(notes).where(eq(notes.id, id)).get()?.k ?? null;
        if (type === 'book') return db.select({ k: books.slug }).from(books).where(eq(books.id, id)).get()?.k ?? null;
        if (type === 'quote') return db.select({ k: quotes.key }).from(quotes).where(eq(quotes.id, id)).get()?.k ?? null;
        return itemKeys.get(id) ?? null;
      };
      const refs = <T extends { targetType: TargetType; targetId: number }, R>(rows: T[], make: (r: T, key: string) => R): R[] =>
        rows.flatMap((r) => {
          const key = keyOf(r.targetType, r.targetId);
          return key === null ? [] : [make(r, key)];
        });
      return {
        app: 'devcheat',
        formatVersion: 2,
        exportedAt: new Date(now()).toISOString(),
        packs: packRows.map((p) => ({
          name: p.name,
          category: p.category,
          sourceUrl: p.sourceUrl,
          version: p.version,
          pinnedDefault: p.pinnedDefault,
          installedAt: p.installedAt,
        })),
        items: itemRows.map((i) => ({
          id: i.id,
          title: i.title,
          body: i.body,
          description: i.description,
          type: i.type,
          language: i.language,
          source: i.source,
          packName: i.packId === null ? null : (packName.get(i.packId) ?? null),
          pinned: i.pinned,
          useCount: i.useCount,
          lastUsedAt: i.lastUsedAt,
          createdAt: i.createdAt,
          updatedAt: i.updatedAt,
          tags: tagMap.get(i.id) ?? [],
        })),
        collections: db
          .select()
          .from(collections)
          .orderBy(collections.id)
          .all()
          .map((c) => ({
            name: c.name,
            createdAt: c.createdAt,
            itemIds: members.filter((m) => m.collectionId === c.id).map((m) => m.itemId),
          })),
        userNotes: db
          .select()
          .from(notes)
          .where(eq(notes.source, 'user'))
          .orderBy(notes.id)
          .all()
          .map((n) => ({ slug: n.slug, title: n.title, body: n.body, readMinutes: n.readMinutes, createdAt: n.createdAt, updatedAt: n.updatedAt })),
        annotations: refs(db.select().from(userNotes).orderBy(userNotes.id).all(), (r, key) => ({
          type: r.targetType,
          key,
          body: r.body,
          createdAt: r.createdAt,
          updatedAt: r.updatedAt,
        })),
        bookmarks: refs(db.select().from(bookmarks).all(), (r, key) => ({ type: r.targetType, key, createdAt: r.createdAt })),
        progress: db
          .select({ slug: notes.slug, status: noteProgress.status, percent: noteProgress.percent, updatedAt: noteProgress.updatedAt })
          .from(noteProgress)
          .innerJoin(notes, eq(notes.id, noteProgress.noteId))
          .all()
          .map((r) => ({ noteSlug: r.slug, status: r.status, percent: r.percent, updatedAt: r.updatedAt })),
      };
    },

    /**
     * Imports a validated backup in one transaction (any error rolls everything back).
     *  - replace: wipes packs, items, tags and collections first, then loads the file.
     *  - merge:   keeps everything on the device; adds what is missing. A pack item matches by
     *             (pack, title), a standalone item by (title, body); matches are skipped.
     */
    importAll(file: BackupFile, mode: ImportMode): BackupImportSummary {
      return db.transaction(() => {
        const summary: BackupImportSummary = {
          mode,
          packsAdded: 0,
          itemsAdded: 0,
          itemsSkipped: 0,
          collectionsAdded: 0,
          notesAdded: 0,
          bookmarksAdded: 0,
        };

        if (mode === 'replace') {
          // the reader's library data; built-in notes, books and quotes ship with the app and stay
          db.delete(userNotes).run();
          db.delete(bookmarks).run();
          db.delete(noteProgress).run();
          db.delete(notes).where(eq(notes.source, 'user')).run();
          db.delete(collectionItems).run();
          db.delete(collections).run();
          db.delete(itemTags).run();
          db.delete(items).run();
          db.delete(tags).run();
          db.delete(packs).run();
        }

        const packIds = new Map<string, number>();
        for (const p of file.packs) {
          const existing = db.select({ id: packs.id }).from(packs).where(eq(packs.name, p.name)).get();
          if (existing) {
            packIds.set(p.name, existing.id);
            continue;
          }
          const id = db.insert(packs).values(p).returning({ id: packs.id }).get().id;
          packIds.set(p.name, id);
          summary.packsAdded++;
        }

        const idMap = new Map<number, number>(); // backup item id -> device item id
        for (const it of file.items) {
          const packId = it.packName !== null ? (packIds.get(it.packName) ?? null) : null;
          const source: ItemSource = packId === null && it.source !== 'user' ? 'user' : it.source;

          const dupe =
            packId !== null
              ? db
                  .select({ id: items.id })
                  .from(items)
                  .where(sql`${items.packId} = ${packId} AND ${items.title} = ${it.title}`)
                  .get()
              : db
                  .select({ id: items.id })
                  .from(items)
                  .where(sql`${items.packId} IS NULL AND ${items.title} = ${it.title} AND ${items.body} = ${it.body}`)
                  .get();
          if (dupe) {
            idMap.set(it.id, dupe.id);
            summary.itemsSkipped++;
            continue;
          }

          const newId = db
            .insert(items)
            .values({
              title: it.title,
              body: it.body,
              description: it.description,
              type: it.type,
              language: it.language,
              source,
              packId,
              pinned: it.pinned,
              useCount: it.useCount,
              lastUsedAt: it.lastUsedAt,
              createdAt: it.createdAt,
              updatedAt: it.updatedAt,
            })
            .returning({ id: items.id })
            .get().id;
          idMap.set(it.id, newId);
          summary.itemsAdded++;

          for (const name of it.tags) {
            db.insert(tags).values({ name }).onConflictDoNothing().run();
            const tag = db.select({ id: tags.id }).from(tags).where(eq(tags.name, name)).get();
            if (tag) db.insert(itemTags).values({ itemId: newId, tagId: tag.id }).onConflictDoNothing().run();
          }
        }

        for (const c of file.collections) {
          let collectionId = db
            .select({ id: collections.id })
            .from(collections)
            .where(sql`${collections.name} = ${c.name} COLLATE NOCASE`)
            .get()?.id;
          if (collectionId === undefined) {
            collectionId = db
              .insert(collections)
              .values({ name: c.name, createdAt: c.createdAt })
              .returning({ id: collections.id })
              .get().id;
            summary.collectionsAdded++;
          }
          for (const oldId of c.itemIds) {
            const itemId = idMap.get(oldId);
            if (itemId === undefined) continue;
            db.insert(collectionItems)
              .values({ collectionId, itemId, addedAt: now() })
              .onConflictDoNothing()
              .run();
          }
        }

        // ---- library data (format 2) ----
        for (const n of file.userNotes ?? []) {
          if (db.select({ id: notes.id }).from(notes).where(eq(notes.slug, n.slug)).get()) continue;
          db.insert(notes)
            .values({ slug: n.slug, title: n.title, summary: '', body: n.body, topic: 'mine', level: 'basics', readMinutes: n.readMinutes, source: 'user', createdAt: n.createdAt, updatedAt: n.updatedAt })
            .run();
          summary.notesAdded++;
        }

        const itemIds = new Map<string, number>();
        const packNames = new Map(db.select().from(packs).all().map((p) => [p.id, p.name]));
        for (const i of db.select().from(items).all()) {
          itemIds.set(itemKey(i.packId === null ? null : (packNames.get(i.packId) ?? null), i.title, i.createdAt), i.id);
        }
        const resolve = (r: BackupRef): number | null => {
          if (r.type === 'note') return db.select({ id: notes.id }).from(notes).where(eq(notes.slug, r.key)).get()?.id ?? null;
          if (r.type === 'book') return db.select({ id: books.id }).from(books).where(eq(books.slug, r.key)).get()?.id ?? null;
          if (r.type === 'quote') return db.select({ id: quotes.id }).from(quotes).where(eq(quotes.key, r.key)).get()?.id ?? null;
          return itemIds.get(r.key) ?? null;
        };

        for (const b of file.bookmarks ?? []) {
          const id = resolve(b);
          if (id === null) continue;
          const res = db.insert(bookmarks).values({ targetType: b.type, targetId: id, createdAt: b.createdAt }).onConflictDoNothing().run();
          if (res.changes > 0) summary.bookmarksAdded++;
        }
        for (const a of file.annotations ?? []) {
          const id = resolve(a);
          if (id === null) continue;
          const dupe = db
            .select({ id: userNotes.id })
            .from(userNotes)
            .where(sql`${userNotes.targetType} = ${a.type} AND ${userNotes.targetId} = ${id} AND ${userNotes.body} = ${a.body}`)
            .get();
          if (!dupe) db.insert(userNotes).values({ targetType: a.type, targetId: id, body: a.body, createdAt: a.createdAt, updatedAt: a.updatedAt }).run();
        }
        for (const p of file.progress ?? []) {
          const noteId = db.select({ id: notes.id }).from(notes).where(eq(notes.slug, p.noteSlug)).get()?.id;
          if (noteId === undefined) continue;
          const existing = db.select().from(noteProgress).where(eq(noteProgress.noteId, noteId)).get();
          // merging never undoes progress already on the device: done wins, otherwise the further read position
          if (existing && (existing.status === 'done' || (p.status !== 'done' && existing.percent >= p.percent))) continue;
          db.insert(noteProgress)
            .values({ noteId, status: p.status, percent: p.percent, updatedAt: p.updatedAt })
            .onConflictDoUpdate({ target: noteProgress.noteId, set: { status: p.status, percent: p.percent, updatedAt: p.updatedAt } })
            .run();
        }
        return summary;
      });
    },
  };
}

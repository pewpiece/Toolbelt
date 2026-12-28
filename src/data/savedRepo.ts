import { and, desc, eq, sql } from 'drizzle-orm';

import { bookmarks, books, items, notes, quotes, userNotes } from '@/db/schema';
import type { AppDb } from '@/db/types';

import type { Clock } from './itemsRepo';
import type { TargetType, UserNote } from './libraryTypes';
import { ValidationError } from './validation';

export interface SavedEntry {
  type: TargetType;
  id: number;
  title: string;
  subtitle: string;
  savedAt: number;
}

const MAX_NOTE = 20000;

export function createSavedRepo(db: AppDb, now: Clock = Date.now) {
  function describe(type: TargetType, id: number): { title: string; subtitle: string } | null {
    if (type === 'note') {
      const r = db.select().from(notes).where(eq(notes.id, id)).get();
      return r ? { title: r.title, subtitle: r.summary } : null;
    }
    if (type === 'book') {
      const r = db.select().from(books).where(eq(books.id, id)).get();
      return r ? { title: r.title, subtitle: r.author } : null;
    }
    if (type === 'quote') {
      const r = db.select().from(quotes).where(eq(quotes.id, id)).get();
      return r ? { title: r.text, subtitle: r.author } : null;
    }
    const r = db.select().from(items).where(eq(items.id, id)).get();
    return r ? { title: r.title, subtitle: r.description } : null;
  }

  function isBookmarked(type: TargetType, id: number): boolean {
    return !!db.select().from(bookmarks).where(and(eq(bookmarks.targetType, type), eq(bookmarks.targetId, id))).get();
  }

  return {
    // ---- bookmarks (saved notes, books, quotes, commands) ----
    isBookmarked,

    /** Flips the bookmark and returns the new state. */
    toggleBookmark(type: TargetType, id: number): boolean {
      if (isBookmarked(type, id)) {
        db.delete(bookmarks).where(and(eq(bookmarks.targetType, type), eq(bookmarks.targetId, id))).run();
        return false;
      }
      db.insert(bookmarks).values({ targetType: type, targetId: id, createdAt: now() }).run();
      return true;
    },

    saved(type?: TargetType): SavedEntry[] {
      const q = db.select().from(bookmarks);
      const rows = (type ? q.where(eq(bookmarks.targetType, type)) : q).orderBy(desc(bookmarks.createdAt)).all();
      const out: SavedEntry[] = [];
      for (const r of rows) {
        const d = describe(r.targetType, r.targetId);
        if (d) out.push({ type: r.targetType, id: r.targetId, savedAt: r.createdAt, ...d });
      }
      return out;
    },

    // ---- the reader's own notes on things ----
    notesFor(type: TargetType, id: number): UserNote[] {
      return db
        .select()
        .from(userNotes)
        .where(and(eq(userNotes.targetType, type), eq(userNotes.targetId, id)))
        .orderBy(desc(userNotes.updatedAt))
        .all();
    },

    addNote(type: TargetType, id: number, body: string): UserNote {
      const text = body.trim();
      if (!text) throw new ValidationError('body', 'Write something first.');
      if (text.length > MAX_NOTE) throw new ValidationError('body', `Too long (max ${MAX_NOTE}).`);
      const t = now();
      return db.insert(userNotes).values({ targetType: type, targetId: id, body: text, createdAt: t, updatedAt: t }).returning().get();
    },

    updateNote(noteId: number, body: string): UserNote {
      const text = body.trim();
      if (!text) throw new ValidationError('body', 'Write something first.');
      if (text.length > MAX_NOTE) throw new ValidationError('body', `Too long (max ${MAX_NOTE}).`);
      const row = db.update(userNotes).set({ body: text, updatedAt: now() }).where(eq(userNotes.id, noteId)).returning().get();
      if (!row) throw new Error('Note not found');
      return row;
    },

    removeNote(noteId: number) {
      db.delete(userNotes).where(eq(userNotes.id, noteId)).run();
    },

    /** One of the reader's notes on a thing, with where it is attached. */
    annotation(noteId: number): UserNote | null {
      return db.select().from(userNotes).where(eq(userNotes.id, noteId)).get() ?? null;
    },

    /** All the reader's notes on things, newest first, with what they are attached to. */
    allAnnotations(): (UserNote & { targetTitle: string })[] {
      const rows = db.select().from(userNotes).orderBy(desc(userNotes.updatedAt)).all();
      const out: (UserNote & { targetTitle: string })[] = [];
      for (const r of rows) {
        const d = describe(r.targetType, r.targetId);
        if (d) out.push({ ...r, targetTitle: d.title });
      }
      return out;
    },

    /** Removes bookmarks and notes whose target no longer exists (after a content update deleted it). */
    pruneOrphans() {
      for (const [type, table] of [['note', 'notes'], ['book', 'books'], ['quote', 'quotes'], ['item', 'items']] as const) {
        db.run(sql.raw(`DELETE FROM bookmarks WHERE target_type = '${type}' AND target_id NOT IN (SELECT id FROM ${table})`));
        db.run(sql.raw(`DELETE FROM user_notes WHERE target_type = '${type}' AND target_id NOT IN (SELECT id FROM ${table})`));
      }
    },
  };
}

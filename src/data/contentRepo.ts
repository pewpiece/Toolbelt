import { and, eq, inArray, notInArray, sql } from 'drizzle-orm';

import { books, notes, quotes, shortcuts, terms, topics, trackSteps, tracks } from '@/db/schema';
import type { AppDb } from '@/db/types';

import type { ApplyContentResult, ContentPack } from './contentTypes';
import type { Clock } from './itemsRepo';
import type { createSavedRepo } from './savedRepo';

/**
 * Applies one built-in content file. Rows are matched by their stable key (slug, key, term, app + action), so
 * ids survive updates and the reader's progress, bookmarks and notes stay attached.
 *  - The reader's own rows (source 'user', or no origin) are never touched.
 *  - Rows this file created earlier but no longer lists are removed.
 */
export function createContentRepo(db: AppDb, saved: ReturnType<typeof createSavedRepo>, now: Clock = Date.now) {
  return {
    apply(pack: ContentPack): ApplyContentResult {
      const origin = pack.id;
      const t = now();
      return db.transaction(() => {
        const result: ApplyContentResult = {
          notes: { added: 0, updated: 0, removed: 0 },
          terms: 0,
          tracks: 0,
          shortcuts: 0,
          books: 0,
          quotes: 0,
          missingSteps: [],
        };

        if (pack.topic) {
          const tp = pack.topic;
          db.insert(topics)
            .values({ slug: tp.slug, title: tp.title, tagline: tp.tagline, glyph: tp.glyph, kind: tp.kind ?? 'notes', position: tp.position })
            .onConflictDoUpdate({
              target: topics.slug,
              set: { title: tp.title, tagline: tp.tagline, glyph: tp.glyph, kind: tp.kind ?? 'notes', position: tp.position },
            })
            .run();
        }

        // notes
        const noteSlugs = (pack.notes ?? []).map((n) => n.slug);
        for (const n of pack.notes ?? []) {
          const values = {
            title: n.title,
            summary: n.summary,
            body: n.body,
            topic: pack.topic?.slug ?? '',
            level: n.level,
            readMinutes: n.minutes,
            fastMoving: n.fastMoving === true,
            related: JSON.stringify(n.related ?? []),
            commands: JSON.stringify(n.commands ?? []),
            origin,
            updatedAt: t,
          };
          const existing = db.select({ id: notes.id, source: notes.source }).from(notes).where(eq(notes.slug, n.slug)).get();
          if (!existing) {
            db.insert(notes).values({ slug: n.slug, source: 'builtin', createdAt: t, ...values }).run();
            result.notes.added++;
          } else if (existing.source === 'builtin') {
            db.update(notes).set(values).where(eq(notes.id, existing.id)).run();
            result.notes.updated++;
          }
        }
        const stale = db
          .select({ id: notes.id })
          .from(notes)
          .where(and(eq(notes.origin, origin), eq(notes.source, 'builtin'), noteSlugs.length ? notInArray(notes.slug, noteSlugs) : sql`1 = 1`))
          .all();
        if (stale.length) {
          db.delete(notes).where(inArray(notes.id, stale.map((s) => s.id))).run();
          result.notes.removed = stale.length;
        }

        // glossary
        const termNames = (pack.terms ?? []).map((x) => x.term.toLowerCase());
        for (const x of pack.terms ?? []) {
          db.insert(terms)
            .values({ term: x.term, definition: x.definition, topic: pack.topic?.slug ?? '', origin })
            .onConflictDoUpdate({ target: sql`${terms.term} COLLATE NOCASE`, set: { definition: x.definition, topic: pack.topic?.slug ?? '', origin } })
            .run();
          result.terms++;
        }
        db.delete(terms)
          .where(and(eq(terms.origin, origin), termNames.length ? sql`lower(${terms.term}) NOT IN (${sql.join(termNames.map((n) => sql`${n}`), sql`, `)})` : sql`1 = 1`))
          .run();

        // tracks (steps are rebuilt each time; progress lives on notes, so it is kept)
        (pack.tracks ?? []).forEach((tr, i) => {
          const row = db
            .insert(tracks)
            .values({ slug: tr.slug, title: tr.title, description: tr.description, topic: pack.topic?.slug ?? '', position: i, origin })
            .onConflictDoUpdate({
              target: tracks.slug,
              set: { title: tr.title, description: tr.description, topic: pack.topic?.slug ?? '', position: i, origin },
            })
            .returning({ id: tracks.id })
            .get();
          db.delete(trackSteps).where(eq(trackSteps.trackId, row.id)).run();
          tr.steps.forEach((slug, position) => {
            const note = db.select({ id: notes.id }).from(notes).where(eq(notes.slug, slug)).get();
            if (!note) {
              result.missingSteps.push(`${tr.slug}: ${slug}`);
              return;
            }
            db.insert(trackSteps).values({ trackId: row.id, noteId: note.id, position }).onConflictDoNothing().run();
          });
          result.tracks++;
        });
        const trackSlugs = (pack.tracks ?? []).map((x) => x.slug);
        db.delete(tracks)
          .where(and(eq(tracks.origin, origin), trackSlugs.length ? notInArray(tracks.slug, trackSlugs) : sql`1 = 1`))
          .run();

        // shortcuts
        (pack.shortcuts ?? []).forEach((s, i) => {
          db.insert(shortcuts)
            .values({ app: s.app, grp: s.group, action: s.action, win: s.win, mac: s.mac, linux: s.linux ?? null, position: i, origin })
            .onConflictDoUpdate({
              target: [shortcuts.app, shortcuts.action],
              set: { grp: s.group, win: s.win, mac: s.mac, linux: s.linux ?? null, position: i, origin },
            })
            .run();
          result.shortcuts++;
        });
        const keep = (pack.shortcuts ?? []).map((s) => `${s.app}\u0000${s.action}`);
        for (const row of db.select().from(shortcuts).where(eq(shortcuts.origin, origin)).all()) {
          if (!keep.includes(`${row.app}\u0000${row.action}`)) db.delete(shortcuts).where(eq(shortcuts.id, row.id)).run();
        }

        // books
        (pack.books ?? []).forEach((b, i) => {
          const v = {
            title: b.title,
            author: b.author,
            category: b.category,
            cover: b.cover,
            oneLine: b.oneLine,
            audience: b.audience,
            keyIdeas: JSON.stringify(b.keyIdeas),
            applyText: b.apply,
            position: i,
            origin,
          };
          db.insert(books).values({ slug: b.slug, ...v }).onConflictDoUpdate({ target: books.slug, set: v }).run();
          result.books++;
        });
        const bookSlugs = (pack.books ?? []).map((b) => b.slug);
        db.delete(books)
          .where(and(eq(books.origin, origin), bookSlugs.length ? notInArray(books.slug, bookSlugs) : sql`1 = 1`))
          .run();

        // quotes
        for (const q of pack.quotes ?? []) {
          const v = { text: q.text, author: q.author, source: q.source ?? '', category: q.category, origin };
          db.insert(quotes).values({ key: q.key, ...v }).onConflictDoUpdate({ target: quotes.key, set: v }).run();
          result.quotes++;
        }
        const quoteKeys = (pack.quotes ?? []).map((q) => q.key);
        db.delete(quotes)
          .where(and(eq(quotes.origin, origin), quoteKeys.length ? notInArray(quotes.key, quoteKeys) : sql`1 = 1`))
          .run();

        saved.pruneOrphans();
        return result;
      });
    },
  };
}

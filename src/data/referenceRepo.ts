import { and, asc, eq, sql } from 'drizzle-orm';

import { books, quotes, shortcuts } from '@/db/schema';
import type { AppDb } from '@/db/types';

import { QUOTE_CATEGORIES, type Book, type OsName, type Quote, type QuoteCategoryName, type Shortcut } from './libraryTypes';

function toShortcut(r: typeof shortcuts.$inferSelect): Shortcut {
  return { id: r.id, app: r.app, group: r.grp, action: r.action, win: r.win, mac: r.mac, linux: r.linux };
}

function toBook(r: typeof books.$inferSelect): Book {
  let keyIdeas: string[] = [];
  try {
    const v: unknown = JSON.parse(r.keyIdeas);
    if (Array.isArray(v)) keyIdeas = v.filter((x): x is string => typeof x === 'string');
  } catch {
    // leave empty
  }
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    author: r.author,
    category: r.category,
    cover: r.cover,
    oneLine: r.oneLine,
    audience: r.audience,
    keyIdeas,
    apply: r.applyText,
    position: r.position,
  };
}

/** The keys to show for an OS. Linux falls back to the Windows keys when no Linux variant is given. */
export function keysFor(s: Pick<Shortcut, 'win' | 'mac' | 'linux'>, os: OsName): string {
  if (os === 'mac') return s.mac;
  if (os === 'linux') return s.linux ?? s.win;
  return s.win;
}

export function createReferenceRepo(db: AppDb) {
  return {
    // ---- shortcuts ----
    shortcutApps(): { app: string; count: number; groups: string[] }[] {
      const rows = db
        .select({ app: shortcuts.app, count: sql<number>`count(*)`, first: sql<number>`min(${shortcuts.position})` })
        .from(shortcuts)
        .groupBy(shortcuts.app)
        .orderBy(sql`min(${shortcuts.position})`, shortcuts.app)
        .all();
      return rows.map((r) => ({
        app: r.app,
        count: r.count,
        groups: db
          .select({ g: shortcuts.grp, first: sql<number>`min(${shortcuts.position})` })
          .from(shortcuts)
          .where(eq(shortcuts.app, r.app))
          .groupBy(shortcuts.grp)
          .orderBy(sql`min(${shortcuts.position})`)
          .all()
          .map((g) => g.g),
      }));
    },

    shortcutsFor(app: string, group?: string): Shortcut[] {
      const cond = group ? and(eq(shortcuts.app, app), eq(shortcuts.grp, group)) : eq(shortcuts.app, app);
      return db.select().from(shortcuts).where(cond).orderBy(asc(shortcuts.position), asc(shortcuts.id)).all().map(toShortcut);
    },

    shortcutById(id: number): Shortcut | null {
      const r = db.select().from(shortcuts).where(eq(shortcuts.id, id)).get();
      return r ? toShortcut(r) : null;
    },

    allShortcuts(): Shortcut[] {
      return db.select().from(shortcuts).orderBy(asc(shortcuts.position), asc(shortcuts.id)).all().map(toShortcut);
    },

    // ---- books ----
    books(): Book[] {
      return db.select().from(books).orderBy(asc(books.position), asc(books.id)).all().map(toBook);
    },
    bookBySlug(slug: string): Book | null {
      const r = db.select().from(books).where(eq(books.slug, slug)).get();
      return r ? toBook(r) : null;
    },
    bookById(id: number): Book | null {
      const r = db.select().from(books).where(eq(books.id, id)).get();
      return r ? toBook(r) : null;
    },

    // ---- quotes ----
    quotes(category?: QuoteCategoryName): Quote[] {
      const q = db.select().from(quotes);
      const rows = (category ? q.where(eq(quotes.category, category)) : q).orderBy(asc(quotes.id)).all();
      return rows as Quote[];
    },
    quoteById(id: number): Quote | null {
      return (db.select().from(quotes).where(eq(quotes.id, id)).get() as Quote | undefined) ?? null;
    },
    quoteCategories(): { category: QuoteCategoryName; count: number }[] {
      const rows = db
        .select({ category: quotes.category, count: sql<number>`count(*)` })
        .from(quotes)
        .groupBy(quotes.category)
        .all();
      const counts = new Map(rows.map((r) => [r.category, r.count]));
      return QUOTE_CATEGORIES.filter((c) => counts.has(c)).map((c) => ({ category: c, count: counts.get(c) ?? 0 }));
    },
    quoteCount(): number {
      return db.select({ n: sql<number>`count(*)` }).from(quotes).get()?.n ?? 0;
    },
  };
}

import { sql } from 'drizzle-orm';

import type { AppDb } from '@/db/types';

import { toFtsQuery, type createItemsRepo } from './itemsRepo';
import type { SearchHit, SearchKind } from './libraryTypes';
import type { Item } from './types';

export interface SearchResults {
  /** Commands, snippets and checklists. */
  items: Item[];
  /** Notes, glossary terms, shortcuts, books, quotes and the reader's own notes, best first. */
  library: SearchHit[];
}

export function createSearchRepo(db: AppDb, itemsRepo: ReturnType<typeof createItemsRepo>) {
  return {
    all(text: string, limit = 20): SearchResults {
      const q = toFtsQuery(text);
      if (!q) return { items: [], library: [] };
      const rows = db.all<{ kind: SearchKind; ref: number; title: string; snippet: string }>(
        sql`SELECT kind, ref, title, snippet(library_fts, 3, '', '', '...', 14) AS snippet
            FROM library_fts
            WHERE library_fts MATCH ${q}
            ORDER BY bm25(library_fts, 0.0, 0.0, 10.0, 1.0, 3.0)
            LIMIT ${limit}`,
      );
      return {
        items: itemsRepo.search(text, {}, limit),
        library: rows.map((r) => ({ kind: r.kind, id: Number(r.ref), title: r.title, snippet: r.snippet })),
      };
    },
  };
}

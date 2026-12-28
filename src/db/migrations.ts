import { sql } from 'drizzle-orm';

import type { AppDb } from './types';

/**
 * Ordered migrations. Each entry is a list of single statements (not one big string) so
 * trigger bodies containing semicolons never need to be split. The applied version is
 * tracked in `PRAGMA user_version`. Never edit a shipped migration: append a new one.
 */
export interface Migration {
  version: number;
  name: string;
  statements: string[];
}


/** Triggers that mirror one content table into the unified `library_fts` index. */
function libraryFtsTriggers(table: string, kind: string, title: string, body: string, extra: string): string[] {
  const row = (r: 'new' | 'old') => (e: string) => e.replace(/\$/g, `${r}.`);
  const n = row('new');
  const insert = `INSERT INTO library_fts (kind, ref, title, body, extra) VALUES ('${kind}', new.id, ${n(title)}, ${n(body)}, ${n(extra)});`;
  const del = `DELETE FROM library_fts WHERE kind = '${kind}' AND ref = old.id;`;
  return [
    `CREATE TRIGGER ${table}_lfts_ai AFTER INSERT ON ${table} BEGIN ${insert} END`,
    `CREATE TRIGGER ${table}_lfts_au AFTER UPDATE ON ${table} BEGIN ${del} ${insert} END`,
    `CREATE TRIGGER ${table}_lfts_ad AFTER DELETE ON ${table} BEGIN ${del} END`,
  ];
}

const LIBRARY_STATEMENTS: string[] = [
  `CREATE TABLE topics (
    slug TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    tagline TEXT NOT NULL DEFAULT '',
    glyph TEXT NOT NULL DEFAULT '',
    kind TEXT NOT NULL DEFAULT 'notes',
    position INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT topics_kind_check CHECK (kind IN ('notes','shortcuts','books','quotes'))
  )`,
  `CREATE TABLE notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    summary TEXT NOT NULL DEFAULT '',
    body TEXT NOT NULL,
    topic TEXT NOT NULL,
    level TEXT NOT NULL DEFAULT 'basics',
    read_minutes INTEGER NOT NULL DEFAULT 3,
    fast_moving INTEGER NOT NULL DEFAULT 0,
    related TEXT NOT NULL DEFAULT '[]',
    commands TEXT NOT NULL DEFAULT '[]',
    source TEXT NOT NULL DEFAULT 'builtin',
    origin TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    CONSTRAINT notes_level_check CHECK (level IN ('basics','intermediate','advanced')),
    CONSTRAINT notes_source_check CHECK (source IN ('user','builtin'))
  )`,
  `CREATE UNIQUE INDEX notes_slug_unique ON notes (slug)`,
  `CREATE INDEX notes_topic_idx ON notes (topic, level)`,
  `CREATE TABLE terms (
    id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
    term TEXT NOT NULL,
    definition TEXT NOT NULL,
    topic TEXT NOT NULL DEFAULT '',
    origin TEXT NOT NULL DEFAULT ''
  )`,
  `CREATE UNIQUE INDEX terms_term_unique ON terms (term COLLATE NOCASE)`,
  `CREATE TABLE tracks (
    id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    topic TEXT NOT NULL,
    position INTEGER NOT NULL DEFAULT 0,
    origin TEXT NOT NULL DEFAULT ''
  )`,
  `CREATE UNIQUE INDEX tracks_slug_unique ON tracks (slug)`,
  `CREATE TABLE track_steps (
    track_id INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
    note_id INTEGER NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    PRIMARY KEY (track_id, note_id)
  )`,
  `CREATE INDEX track_steps_note_idx ON track_steps (note_id)`,
  `CREATE TABLE shortcuts (
    id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
    app TEXT NOT NULL,
    grp TEXT NOT NULL DEFAULT 'Essentials',
    action TEXT NOT NULL,
    win TEXT NOT NULL,
    mac TEXT NOT NULL,
    linux TEXT,
    position INTEGER NOT NULL DEFAULT 0,
    origin TEXT NOT NULL DEFAULT ''
  )`,
  `CREATE UNIQUE INDEX shortcuts_app_action_unique ON shortcuts (app, action)`,
  `CREATE TABLE books (
    id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
    slug TEXT NOT NULL,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    category TEXT NOT NULL,
    cover TEXT NOT NULL DEFAULT '#3C5A64',
    one_line TEXT NOT NULL,
    audience TEXT NOT NULL DEFAULT '',
    key_ideas TEXT NOT NULL DEFAULT '[]',
    apply_text TEXT NOT NULL DEFAULT '',
    position INTEGER NOT NULL DEFAULT 0,
    origin TEXT NOT NULL DEFAULT ''
  )`,
  `CREATE UNIQUE INDEX books_slug_unique ON books (slug)`,
  `CREATE TABLE quotes (
    id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
    key TEXT NOT NULL,
    text TEXT NOT NULL,
    author TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL,
    origin TEXT NOT NULL DEFAULT ''
  )`,
  `CREATE UNIQUE INDEX quotes_key_unique ON quotes (key)`,
  `CREATE INDEX quotes_category_idx ON quotes (category)`,
  `CREATE TABLE bookmarks (
    target_type TEXT NOT NULL,
    target_id INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (target_type, target_id),
    CONSTRAINT bookmarks_type_check CHECK (target_type IN ('note','book','quote','item'))
  )`,
  `CREATE TABLE user_notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
    target_type TEXT NOT NULL,
    target_id INTEGER NOT NULL,
    body TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    CONSTRAINT user_notes_type_check CHECK (target_type IN ('note','book','quote','item'))
  )`,
  `CREATE INDEX user_notes_target_idx ON user_notes (target_type, target_id)`,
  `CREATE TABLE note_progress (
    note_id INTEGER PRIMARY KEY NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'reading',
    percent REAL NOT NULL DEFAULT 0,
    updated_at INTEGER NOT NULL,
    CONSTRAINT note_progress_status_check CHECK (status IN ('reading','done'))
  )`,

  // One search index for everything that is not a command (commands keep items_fts).
  `CREATE VIRTUAL TABLE library_fts USING fts5(kind UNINDEXED, ref UNINDEXED, title, body, extra)`,
  ...libraryFtsTriggers('notes', 'note', '$title', "$summary || ' ' || $body", '$topic'),
  ...libraryFtsTriggers('terms', 'term', '$term', '$definition', '$topic'),
  ...libraryFtsTriggers('shortcuts', 'shortcut', '$action', "$app || ' ' || $win || ' ' || $mac", '$grp'),
  ...libraryFtsTriggers('books', 'book', '$title', "$author || ' ' || $one_line || ' ' || $key_ideas || ' ' || $apply_text", '$category'),
  ...libraryFtsTriggers('quotes', 'quote', '$author', '$text', '$category'),
  ...libraryFtsTriggers('user_notes', 'user_note', "'My note'", '$body', "''"),
];

export const migrations: Migration[] = [
  {
    version: 1,
    name: 'initial schema, FTS5 and sync triggers',
    statements: [
      `CREATE TABLE packs (
        id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        source_url TEXT,
        version TEXT NOT NULL DEFAULT '1',
        pinned_default INTEGER NOT NULL DEFAULT 0,
        installed_at INTEGER NOT NULL
      )`,
      `CREATE UNIQUE INDEX packs_name_unique ON packs (name)`,
      `CREATE TABLE items (
        id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
        title TEXT NOT NULL,
        body TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        type TEXT NOT NULL DEFAULT 'snippet',
        language TEXT,
        source TEXT NOT NULL DEFAULT 'user',
        pack_id INTEGER REFERENCES packs(id) ON DELETE SET NULL,
        pinned INTEGER NOT NULL DEFAULT 0,
        use_count INTEGER NOT NULL DEFAULT 0,
        last_used_at INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        CONSTRAINT items_type_check CHECK (type in ('snippet','command','checklist')),
        CONSTRAINT items_source_check CHECK (source in ('user','builtin','tldr','url'))
      )`,
      `CREATE INDEX items_pack_idx ON items (pack_id)`,
      `CREATE INDEX items_pinned_idx ON items (pinned)`,
      `CREATE INDEX items_use_count_idx ON items (use_count)`,
      `CREATE TABLE tags (
        id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
        name TEXT NOT NULL
      )`,
      `CREATE UNIQUE INDEX tags_name_unique ON tags (name)`,
      `CREATE TABLE item_tags (
        item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
        tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
        PRIMARY KEY (item_id, tag_id)
      )`,
      `CREATE INDEX item_tags_tag_idx ON item_tags (tag_id)`,
      `CREATE TABLE collections (
        id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
        name TEXT NOT NULL,
        created_at INTEGER NOT NULL
      )`,
      `CREATE TABLE collection_items (
        collection_id INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
        item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
        added_at INTEGER NOT NULL,
        PRIMARY KEY (collection_id, item_id)
      )`,
      `CREATE INDEX collection_items_item_idx ON collection_items (item_id)`,
      `CREATE TABLE settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL
      )`,

      // Full-text index. rowid is items.id. Standalone (not external-content) because
      // the "tags" column is derived from another table.
      `CREATE VIRTUAL TABLE items_fts USING fts5(title, body, description, tags)`,
      `CREATE TRIGGER items_fts_ai AFTER INSERT ON items BEGIN
        INSERT INTO items_fts (rowid, title, body, description, tags)
        VALUES (new.id, new.title, new.body, new.description, '');
      END`,
      `CREATE TRIGGER items_fts_au AFTER UPDATE OF title, body, description ON items BEGIN
        UPDATE items_fts
        SET title = new.title, body = new.body, description = new.description
        WHERE rowid = new.id;
      END`,
      `CREATE TRIGGER items_fts_ad AFTER DELETE ON items BEGIN
        DELETE FROM items_fts WHERE rowid = old.id;
      END`,
      `CREATE TRIGGER item_tags_fts_ai AFTER INSERT ON item_tags BEGIN
        UPDATE items_fts SET tags = (
          SELECT coalesce(group_concat(t.name, ' '), '')
          FROM item_tags it JOIN tags t ON t.id = it.tag_id
          WHERE it.item_id = new.item_id
        ) WHERE rowid = new.item_id;
      END`,
      `CREATE TRIGGER item_tags_fts_ad AFTER DELETE ON item_tags BEGIN
        UPDATE items_fts SET tags = (
          SELECT coalesce(group_concat(t.name, ' '), '')
          FROM item_tags it JOIN tags t ON t.id = it.tag_id
          WHERE it.item_id = old.item_id
        ) WHERE rowid = old.item_id;
      END`,
      `CREATE TRIGGER tags_fts_au AFTER UPDATE OF name ON tags BEGIN
        UPDATE items_fts SET tags = (
          SELECT coalesce(group_concat(t.name, ' '), '')
          FROM item_tags it JOIN tags t ON t.id = it.tag_id
          WHERE it.item_id = items_fts.rowid
        ) WHERE rowid IN (SELECT item_id FROM item_tags WHERE tag_id = new.id);
      END`,
    ],
  },
  {
    version: 2,
    name: 'library: notes, tracks, terms, shortcuts, books, quotes, bookmarks, progress, unified search',
    statements: LIBRARY_STATEMENTS,
  },
];

export const LATEST_VERSION = migrations[migrations.length - 1].version;

/** Applies pending migrations inside a transaction each. Safe to call on every launch. */
export function runMigrations(db: AppDb): number {
  db.run(sql`PRAGMA foreign_keys = ON`);
  const row = db.get<{ user_version: number }>(sql`PRAGMA user_version`);
  const current = row?.user_version ?? 0;
  for (const m of migrations) {
    if (m.version <= current) continue;
    db.transaction((tx) => {
      for (const stmt of m.statements) tx.run(sql.raw(stmt));
      tx.run(sql.raw(`PRAGMA user_version = ${m.version}`));
    });
  }
  return LATEST_VERSION;
}

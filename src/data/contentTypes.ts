import type { Level, QuoteCategoryName, TopicKind } from './libraryTypes';

/** The on-disk format of a built-in content file (assets/content/*.json). */
export interface ContentPack {
  /** Unique id of the file; stored as `origin` on every row it creates. */
  id: string;
  /** Bump when the content changes, so installed copies update. */
  version: string;
  topic?: { slug: string; title: string; tagline: string; glyph: string; kind?: TopicKind; position: number };
  notes?: NoteDef[];
  terms?: TermDef[];
  tracks?: TrackDef[];
  shortcuts?: ShortcutDef[];
  books?: BookDef[];
  quotes?: QuoteDef[];
}

export interface NoteDef {
  slug: string;
  title: string;
  /** "In one line": the plain-English version. */
  summary: string;
  /** Lite Markdown, see services/content/markdown.ts. */
  body: string;
  level: Level;
  minutes: number;
  fastMoving?: boolean;
  related?: string[];
  /** "Pack name::item title" references to existing commands. */
  commands?: string[];
}

export interface TermDef {
  term: string;
  definition: string;
}

export interface TrackDef {
  slug: string;
  title: string;
  description: string;
  /** Note slugs in reading order (may come from other files). */
  steps: string[];
}

export interface ShortcutDef {
  app: string;
  group: string;
  action: string;
  win: string;
  mac: string;
  linux?: string;
}

export interface BookDef {
  slug: string;
  title: string;
  author: string;
  category: string;
  cover: string;
  oneLine: string;
  audience: string;
  keyIdeas: string[];
  apply: string;
}

export interface QuoteDef {
  key: string;
  text: string;
  author: string;
  source?: string;
  category: QuoteCategoryName;
}

export interface ApplyContentResult {
  notes: { added: number; updated: number; removed: number };
  terms: number;
  tracks: number;
  shortcuts: number;
  books: number;
  quotes: number;
  /** Track steps whose note slug could not be found. */
  missingSteps: string[];
}

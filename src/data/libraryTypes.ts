export const LEVELS = ['basics', 'intermediate', 'advanced'] as const;
export type Level = (typeof LEVELS)[number];

export const TOPIC_KINDS = ['notes', 'shortcuts', 'books', 'quotes'] as const;
export type TopicKind = (typeof TOPIC_KINDS)[number];

export const QUOTE_CATEGORIES = ['focus', 'craft', 'learning', 'resilience', 'tech', 'reflection'] as const;
export type QuoteCategoryName = (typeof QUOTE_CATEGORIES)[number];

export const OS_NAMES = ['windows', 'mac', 'linux'] as const;
export type OsName = (typeof OS_NAMES)[number];

/** What a bookmark, a saved note or a user note can point at. */
export type TargetType = 'note' | 'book' | 'quote' | 'item';

export interface Topic {
  slug: string;
  title: string;
  tagline: string;
  glyph: string;
  kind: TopicKind;
  position: number;
  /** Notes, shortcuts, books or quotes in this topic, depending on `kind`. */
  count: number;
}

export interface Note {
  id: number;
  slug: string;
  title: string;
  summary: string;
  body: string;
  topic: string;
  level: Level;
  readMinutes: number;
  fastMoving: boolean;
  related: string[];
  /** "Pack name::item title" references to commands that go with the note. */
  commands: string[];
  source: 'user' | 'builtin';
  createdAt: number;
  updatedAt: number;
}

export interface NoteInput {
  title: string;
  body: string;
}

export interface Term {
  id: number;
  term: string;
  definition: string;
  topic: string;
}

export type StepStatus = 'new' | 'reading' | 'done';

export interface Track {
  id: number;
  slug: string;
  title: string;
  description: string;
  topic: string;
  position: number;
  total: number;
  done: number;
}

export interface TrackStep {
  noteId: number;
  slug: string;
  title: string;
  level: Level;
  readMinutes: number;
  position: number;
  status: StepStatus;
}

export interface Shortcut {
  id: number;
  app: string;
  group: string;
  action: string;
  win: string;
  mac: string;
  linux: string | null;
}

export interface Book {
  id: number;
  slug: string;
  title: string;
  author: string;
  category: string;
  cover: string;
  oneLine: string;
  audience: string;
  keyIdeas: string[];
  apply: string;
  position: number;
}

export interface Quote {
  id: number;
  key: string;
  text: string;
  author: string;
  source: string;
  category: QuoteCategoryName;
}

export interface UserNote {
  id: number;
  targetType: TargetType;
  targetId: number;
  body: string;
  createdAt: number;
  updatedAt: number;
}

export type SearchKind = 'note' | 'term' | 'shortcut' | 'book' | 'quote' | 'user_note';

export interface SearchHit {
  kind: SearchKind;
  id: number;
  title: string;
  snippet: string;
}

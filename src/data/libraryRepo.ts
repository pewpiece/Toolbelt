import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';

import { items, noteProgress, notes, packs, terms, topics, trackSteps, tracks } from '@/db/schema';
import type { AppDb } from '@/db/types';

import type { Clock } from './itemsRepo';
import type { Item } from './types';
import { type Level, type Note, type NoteInput, type StepStatus, type Term, type Topic, type Track, type TrackStep } from './libraryTypes';
import { ValidationError } from './validation';

type NoteRow = typeof notes.$inferSelect;

const LEVEL_ORDER = sql`CASE ${notes.level} WHEN 'basics' THEN 0 WHEN 'intermediate' THEN 1 ELSE 2 END`;

function parseList(json: string): string[] {
  try {
    const v: unknown = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function toNote(r: NoteRow): Note {
  return { ...r, related: parseList(r.related), commands: parseList(r.commands) };
}

export const USER_TOPIC = 'mine';

export function createLibraryRepo(db: AppDb, now: Clock = Date.now) {
  function noteWhere(cond: ReturnType<typeof eq>): Note | null {
    const r = db.select().from(notes).where(cond).get();
    return r ? toNote(r) : null;
  }

  function stepStatuses(noteIds: number[]): Map<number, StepStatus> {
    if (noteIds.length === 0) return new Map();
    const rows = db.select().from(noteProgress).where(inArray(noteProgress.noteId, noteIds)).all();
    return new Map(rows.map((r) => [r.noteId, r.status === 'done' ? 'done' : 'reading']));
  }

  function trackWithCounts(t: typeof tracks.$inferSelect): Track {
    const total = db.select({ n: sql<number>`count(*)` }).from(trackSteps).where(eq(trackSteps.trackId, t.id)).get()?.n ?? 0;
    const done =
      db
        .select({ n: sql<number>`count(*)` })
        .from(trackSteps)
        .innerJoin(noteProgress, eq(noteProgress.noteId, trackSteps.noteId))
        .where(and(eq(trackSteps.trackId, t.id), eq(noteProgress.status, 'done')))
        .get()?.n ?? 0;
    return { id: t.id, slug: t.slug, title: t.title, description: t.description, topic: t.topic, position: t.position, total, done };
  }

  const api = {
    // ---- topics ----
    topics(): Topic[] {
      return db
        .select()
        .from(topics)
        .orderBy(topics.position, topics.title)
        .all()
        .map((t) => ({ ...t, count: api.topicCount(t.slug, t.kind) }));
    },

    /** How many entries a topic holds, by what the topic is made of. */
    topicCount(slug: string, kind: Topic['kind']): number {
      const count = (from: string, where: string) =>
        db.get<{ n: number }>(sql.raw(`SELECT count(*) AS n FROM ${from} WHERE ${where}`))?.n ?? 0;
      if (kind === 'shortcuts') return count('shortcuts', '1 = 1');
      if (kind === 'books') return count('books', '1 = 1');
      if (kind === 'quotes') return count('quotes', '1 = 1');
      return db.select({ n: sql<number>`count(*)` }).from(notes).where(eq(notes.topic, slug)).get()?.n ?? 0;
    },

    topic(slug: string): Topic | null {
      return api.topics().find((t) => t.slug === slug) ?? null;
    },

    // ---- notes ----
    noteBySlug: (slug: string) => noteWhere(eq(notes.slug, slug)),
    noteById: (id: number) => noteWhere(eq(notes.id, id)),

    /** Notes of a topic, Basics first, then in the order they were authored. */
    notesByTopic(topic: string, level?: Level): Note[] {
      const cond = level ? and(eq(notes.topic, topic), eq(notes.level, level)) : eq(notes.topic, topic);
      return db.select().from(notes).where(cond).orderBy(LEVEL_ORDER, asc(notes.id)).all().map(toNote);
    },

    noteCount(): number {
      return db.select({ n: sql<number>`count(*)` }).from(notes).get()?.n ?? 0;
    },

    allNotes(): Note[] {
      return db.select().from(notes).orderBy(asc(notes.id)).all().map(toNote);
    },

    relatedNotes(note: Note): Note[] {
      if (note.related.length === 0) return [];
      return db.select().from(notes).where(inArray(notes.slug, note.related)).all().map(toNote);
    },

    /** Commands a note points at ("Pack::Title"), skipping any that no longer exist. */
    commandsFor(note: Note): Item[] {
      const out: Item[] = [];
      for (const ref of note.commands) {
        const [packName, ...rest] = ref.split('::');
        const title = rest.join('::');
        const row = db
          .select({ item: items })
          .from(items)
          .innerJoin(packs, eq(items.packId, packs.id))
          .where(and(eq(packs.name, packName), eq(items.title, title)))
          .get();
        if (row) out.push({ ...row.item, tags: [] });
      }
      return out;
    },

    /** Notes that explain a given command (the reverse of `commandsFor`). */
    notesForItem(item: Pick<Item, 'packId' | 'title'>): Note[] {
      if (item.packId === null) return [];
      const pack = db.select({ name: packs.name }).from(packs).where(eq(packs.id, item.packId)).get();
      if (!pack) return [];
      const ref = `${pack.name}::${item.title}`;
      return db.all<NoteRow>(
        sql`SELECT n.* FROM notes n WHERE EXISTS (SELECT 1 FROM json_each(n.commands) j WHERE j.value = ${ref}) ORDER BY n.id`,
      ).map((r) => toNote(snakeToNote(r)));
    },

    // ---- the user's own standalone notes ----
    createUserNote(input: NoteInput): Note {
      const title = input.title.trim();
      const body = input.body.trim();
      if (!title) throw new ValidationError('title', 'Title is required.');
      if (!body) throw new ValidationError('body', 'Write something first.');
      if (title.length > 200) throw new ValidationError('title', 'Title is too long (max 200).');
      if (body.length > 50000) throw new ValidationError('body', 'Note is too long (max 50000).');
      const t = now();
      const row = db
        .insert(notes)
        .values({
          slug: `my-${t.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
          title,
          summary: '',
          body,
          topic: USER_TOPIC,
          level: 'basics',
          readMinutes: Math.max(1, Math.round(body.split(/\s+/).length / 200)),
          source: 'user',
          createdAt: t,
          updatedAt: t,
        })
        .returning()
        .get();
      return toNote(row);
    },

    updateUserNote(id: number, input: NoteInput): Note {
      const existing = noteWhere(and(eq(notes.id, id), eq(notes.source, 'user'))!);
      if (!existing) throw new Error('Note not found');
      const title = input.title.trim();
      const body = input.body.trim();
      if (!title) throw new ValidationError('title', 'Title is required.');
      if (!body) throw new ValidationError('body', 'Write something first.');
      const row = db
        .update(notes)
        .set({ title, body, readMinutes: Math.max(1, Math.round(body.split(/\s+/).length / 200)), updatedAt: now() })
        .where(eq(notes.id, id))
        .returning()
        .get();
      return toNote(row);
    },

    deleteUserNote(id: number) {
      db.delete(notes).where(and(eq(notes.id, id), eq(notes.source, 'user'))).run();
    },

    userNotes(): Note[] {
      return db.select().from(notes).where(eq(notes.source, 'user')).orderBy(desc(notes.updatedAt)).all().map(toNote);
    },

    // ---- glossary ----
    terms(): Term[] {
      return db.select().from(terms).orderBy(sql`${terms.term} COLLATE NOCASE`).all();
    },

    termById(id: number): Term | null {
      return db.select().from(terms).where(eq(terms.id, id)).get() ?? null;
    },

    term(text: string): Term | null {
      return db.select().from(terms).where(sql`${terms.term} = ${text.trim()} COLLATE NOCASE`).get() ?? null;
    },

    // ---- tracks and progress ----
    tracks(topic?: string): Track[] {
      const q = db.select().from(tracks);
      const rows = (topic ? q.where(eq(tracks.topic, topic)) : q).orderBy(tracks.position, tracks.id).all();
      return rows.map(trackWithCounts);
    },

    track(slug: string): Track | null {
      const t = db.select().from(tracks).where(eq(tracks.slug, slug)).get();
      return t ? trackWithCounts(t) : null;
    },

    trackSteps(trackId: number): TrackStep[] {
      const rows = db
        .select({ n: notes, position: trackSteps.position })
        .from(trackSteps)
        .innerJoin(notes, eq(notes.id, trackSteps.noteId))
        .where(eq(trackSteps.trackId, trackId))
        .orderBy(trackSteps.position)
        .all();
      const status = stepStatuses(rows.map((r) => r.n.id));
      return rows.map((r) => ({
        noteId: r.n.id,
        slug: r.n.slug,
        title: r.n.title,
        level: r.n.level,
        readMinutes: r.n.readMinutes,
        position: r.position,
        status: status.get(r.n.id) ?? 'new',
      }));
    },

    /** The first step of a track that is not done, or null when finished. */
    nextStep(trackId: number): TrackStep | null {
      return api.trackSteps(trackId).find((s) => s.status !== 'done') ?? null;
    },

    /** Tracks a note belongs to, each with the step that follows it (null when it is the last). */
    tracksContaining(noteId: number): { track: Track; position: number; next: TrackStep | null }[] {
      const rows = db.select({ trackId: trackSteps.trackId }).from(trackSteps).where(eq(trackSteps.noteId, noteId)).all();
      const out: { track: Track; position: number; next: TrackStep | null }[] = [];
      for (const r of rows) {
        const t = db.select().from(tracks).where(eq(tracks.id, r.trackId)).get();
        if (!t) continue;
        const steps = api.trackSteps(t.id);
        const index = steps.findIndex((s) => s.noteId === noteId);
        out.push({ track: trackWithCounts(t), position: index + 1, next: steps[index + 1] ?? null });
      }
      return out;
    },

    /** Tracks the reader touched, most recent first, with their next step. Finished tracks are left out. */
    inProgressTracks(): { track: Track; next: TrackStep }[] {
      const rows = db
        .select({ trackId: trackSteps.trackId, last: sql<number>`max(${noteProgress.updatedAt})` })
        .from(trackSteps)
        .innerJoin(noteProgress, eq(noteProgress.noteId, trackSteps.noteId))
        .groupBy(trackSteps.trackId)
        .orderBy(desc(sql`max(${noteProgress.updatedAt})`))
        .all();
      const out: { track: Track; next: TrackStep }[] = [];
      for (const r of rows) {
        const t = db.select().from(tracks).where(eq(tracks.id, r.trackId)).get();
        if (!t) continue;
        const next = api.nextStep(t.id);
        if (next) out.push({ track: trackWithCounts(t), next });
      }
      return out;
    },

    progress(noteId: number): { status: StepStatus; percent: number } {
      const r = db.select().from(noteProgress).where(eq(noteProgress.noteId, noteId)).get();
      return r ? { status: r.status === 'done' ? 'done' : 'reading', percent: r.percent } : { status: 'new', percent: 0 };
    },

    /** Remember how far a note was read (0 to 1). A finished note stays finished. */
    setProgress(noteId: number, percent: number) {
      const p = Math.min(1, Math.max(0, percent));
      const existing = db.select().from(noteProgress).where(eq(noteProgress.noteId, noteId)).get();
      if (existing?.status === 'done') return;
      if (existing && p <= existing.percent) return;
      db.insert(noteProgress)
        .values({ noteId, status: 'reading', percent: p, updatedAt: now() })
        .onConflictDoUpdate({ target: noteProgress.noteId, set: { percent: p, updatedAt: now() } })
        .run();
    },

    setDone(noteId: number, done: boolean) {
      if (!done) {
        db.delete(noteProgress).where(eq(noteProgress.noteId, noteId)).run();
        return;
      }
      db.insert(noteProgress)
        .values({ noteId, status: 'done', percent: 1, updatedAt: now() })
        .onConflictDoUpdate({ target: noteProgress.noteId, set: { status: 'done', percent: 1, updatedAt: now() } })
        .run();
    },

    /** Notes the reader opened recently (any state), newest first. */
    recentNotes(limit = 10): Note[] {
      return db
        .select({ n: notes })
        .from(noteProgress)
        .innerJoin(notes, eq(notes.id, noteProgress.noteId))
        .orderBy(desc(noteProgress.updatedAt))
        .limit(limit)
        .all()
        .map((r) => toNote(r.n));
    },
  };
  return api;
}

/** Raw `SELECT n.*` rows come back with snake_case keys; map them to the typed row shape. */
function snakeToNote(r: Record<string, unknown>): NoteRow {
  if ('readMinutes' in r) return r as unknown as NoteRow;
  return {
    id: r.id as number,
    slug: r.slug as string,
    title: r.title as string,
    summary: r.summary as string,
    body: r.body as string,
    topic: r.topic as string,
    level: r.level as Level,
    readMinutes: r.read_minutes as number,
    fastMoving: Boolean(r.fast_moving),
    related: r.related as string,
    commands: r.commands as string,
    source: r.source as 'user' | 'builtin',
    origin: r.origin as string,
    createdAt: r.created_at as number,
    updatedAt: r.updated_at as number,
  };
}


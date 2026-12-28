import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { Icon } from '@/features/common/Icon';
import { ScreenHeader } from '@/features/common/ScreenHeader';
import { T } from '@/features/common/Typography';
import { Button, Chip, EmptyState, ErrorState, ProgressBar, Screen } from '@/features/common/ui';
import { useQuery } from '@/features/common/useQuery';
import { ItemCard } from '@/features/items/ItemCard';
import { BookmarkButton } from '@/features/saved/BookmarkButton';
import { MyNotes } from '@/features/saved/MyNotes';
import { useTheme } from '@/features/settings/theme';
import { useCopy } from '@/store/copy';
import { useLibrary } from '@/store/library';
import { getRepos } from '@/store/repos';
import { useToast } from '@/store/toast';

import { LevelBadge, NoteCard } from './NoteCard';
import { ReadingOptions } from './ReadingOptions';
import { RichText } from './RichText';
import { TermSheet } from './TermSheet';

const SAVE_EVERY = 0.05;

export default function NoteScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const { colors, space, radius } = useTheme();
  const bump = useLibrary((s) => s.bump);
  const requestCopy = useCopy((s) => s.requestCopy);
  const [pct, setPct] = useState(0);
  const [term, setTerm] = useState<{ shown: string; definition: string | null } | null>(null);
  const [options, setOptions] = useState(false);
  const lastSaved = useRef(0);
  const noteId = useRef<number | null>(null);
  const best = useRef(0);

  const { data, error, reload } = useQuery(() => {
    const lib = getRepos().library;
    const note = lib.noteBySlug(slug);
    if (!note) return { note: null };
    return {
      note,
      topic: lib.topic(note.topic),
      commands: lib.commandsFor(note),
      related: lib.relatedNotes(note),
      tracks: lib.tracksContaining(note.id),
      progress: lib.progress(note.id),
    };
  }, slug);

  const loadedId = data?.note?.id ?? null;
  useEffect(() => {
    noteId.current = loadedId;
  }, [loadedId]);

  // Save how far the reader got when leaving the screen.
  useEffect(() => {
    return () => {
      if (noteId.current !== null && best.current > lastSaved.current) {
        getRepos().library.setProgress(noteId.current, best.current);
        useLibrary.getState().bump();
      }
    };
  }, []);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;
  if (!data.note) {
    return (
      <Screen>
        <ScreenHeader />
        <EmptyState title="Note not found" hint="It may have been removed in an update." />
      </Screen>
    );
  }
  const { note, topic, commands, related, tracks, progress } = data;
  const done = progress?.status === 'done';

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const { contentOffset, layoutMeasurement, contentSize } = e.nativeEvent;
    if (contentSize.height <= 0) return;
    const p = Math.min(1, (contentOffset.y + layoutMeasurement.height) / contentSize.height);
    best.current = Math.max(best.current, p);
    setPct(p);
    if (p - lastSaved.current >= SAVE_EVERY) {
      lastSaved.current = p;
      getRepos().library.setProgress(note!.id, p);
    }
  }

  function toggleDone() {
    getRepos().library.setDone(note!.id, !done);
    bump();
    useToast.getState().show(done ? 'Marked as unread' : 'Marked as read');
  }

  const open = (n: { slug: string }) => router.push({ pathname: '/note/[slug]', params: { slug: n.slug } });
  const nextInTrack = tracks.find((t) => t.next)?.next ?? null;

  return (
    <Screen>
      <ScreenHeader
        eyebrow={topic ? topic.title : 'My notes'}
        backLabel={topic ? topic.title : 'Back'}
        right={
          <View style={{ flexDirection: 'row' }}>
            {note.source === 'user' ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Edit this note"
                testID="edit-my-note"
                onPress={() => router.push({ pathname: '/mynote/edit', params: { id: String(note.id) } })}
                style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
              >
                <Icon name="edit-2" size={20} color="muted" />
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="button" accessibilityLabel="Reading options" testID="reading-options" onPress={() => setOptions(true)} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
              <T variant="bodyStrong" color="muted">
                Aa
              </T>
            </Pressable>
            <BookmarkButton type="note" id={note.id} />
          </View>
        }
      />
      <View style={{ paddingHorizontal: space.xl, marginBottom: space.xs }}>
        <ProgressBar value={done ? 1 : pct} label="Reading progress" />
      </View>
      <ScrollView testID="note-scroll" onScroll={onScroll} scrollEventThrottle={120} contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge * 2, paddingTop: space.md }}>
        <T variant="h1" accessibilityRole="header">
          {note.title}
        </T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginTop: space.sm, marginBottom: space.lg }}>
          <LevelBadge level={note.level} />
          <T variant="caption" color="muted" style={{ marginLeft: space.md }}>
            {note.readMinutes} min read
          </T>
          {note.fastMoving ? (
            <View style={{ marginLeft: space.md }}>
              <Chip label="Check current docs" />
            </View>
          ) : null}
        </View>

        {note.summary ? (
          <View style={{ borderLeftWidth: 3, borderLeftColor: colors.accent, backgroundColor: colors.accentSoft, borderTopRightRadius: radius.md, borderBottomRightRadius: radius.md, padding: space.md + 2 }}>
            <T variant="eyebrow" color="accent" style={{ marginBottom: space.xs }}>
              In one line
            </T>
            <T variant="reading">{note.summary}</T>
          </View>
        ) : null}

        <RichText
          body={note.body}
          onTerm={(key, shown) => setTerm({ shown, definition: getRepos().library.term(key)?.definition ?? null })}
        />

        {commands.length > 0 ? (
          <View style={{ marginTop: space.xxl }}>
            <T variant="h3" accessibilityRole="header" style={{ marginBottom: space.md }}>
              Try it
            </T>
            {commands.map((c) => (
              <ItemCard key={c.id} item={c} onOpen={(i) => router.push({ pathname: '/item/[id]', params: { id: String(i.id) } })} onCopy={requestCopy} />
            ))}
          </View>
        ) : null}

        {related.length > 0 ? (
          <View style={{ marginTop: space.xxl }}>
            <T variant="h3" accessibilityRole="header" style={{ marginBottom: space.md }}>
              Go deeper
            </T>
            {related.map((n) => (
              <NoteCard key={n.id} note={n} onPress={open} />
            ))}
          </View>
        ) : null}

        {note.source === 'user' ? null : <MyNotes type="note" id={note.id} />}

        <Button
          label={done ? '\u2713 Read. Mark as unread' : 'Mark as read'}
          variant={done ? 'secondary' : 'primary'}
          onPress={toggleDone}
          style={{ marginTop: space.xxl }}
          testID="mark-read"
        />
        {nextInTrack ? (
          <Pressable
            testID="next-in-track"
            accessibilityRole="button"
            accessibilityLabel={`Next in track: ${nextInTrack.title}`}
            onPress={() => open(nextInTrack)}
            style={{ marginTop: space.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderColor: colors.rule, borderWidth: 1, borderRadius: radius.lg, padding: space.lg }}
          >
            <View style={{ flex: 1 }}>
              <T variant="eyebrow" color="accent">
                Next in track
              </T>
              <T variant="h3" style={{ marginTop: space.xs }}>
                {nextInTrack.title}
              </T>
            </View>
            <Icon name="arrow-right" size={22} color="accent" />
          </Pressable>
        ) : null}
      </ScrollView>
      <TermSheet term={term?.shown ?? null} definition={term?.definition ?? null} onClose={() => setTerm(null)} />
      <ReadingOptions visible={options} onClose={() => setOptions(false)} />
    </Screen>
  );
}

import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { LEVELS, type Level } from '@/data/libraryTypes';
import { ScreenHeader } from '@/features/common/ScreenHeader';
import { T } from '@/features/common/Typography';
import { Card, Chip, EmptyState, ErrorState, ProgressBar, Screen, SectionHeader } from '@/features/common/ui';
import { useQuery } from '@/features/common/useQuery';
import { useTheme } from '@/features/settings/theme';
import { getRepos } from '@/store/repos';

import { NoteCard } from './NoteCard';

const LEVEL_LABEL: Record<Level, string> = { basics: 'Basics', intermediate: 'Intermediate', advanced: 'Advanced' };

/** One subject: its learning tracks, then its notes, filterable by level. */
export default function TopicScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const { space } = useTheme();
  const [level, setLevel] = useState<Level | null>(null);
  const { data, error, reload } = useQuery(() => {
    const lib = getRepos().library;
    const topic = lib.topic(slug);
    if (!topic) return { topic: null };
    const notes = lib.notesByTopic(slug, level ?? undefined);
    return { topic, tracks: lib.tracks(slug), notes, status: new Map(notes.map((n) => [n.id, lib.progress(n.id).status])) };
  }, `${slug}|${level}`);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;
  if (!data.topic) {
    return (
      <Screen>
        <ScreenHeader backLabel="Library" />
        <EmptyState title="Topic not found" />
      </Screen>
    );
  }
  const { topic, tracks, notes, status } = data;

  return (
    <Screen>
      <ScreenHeader eyebrow="Topic" title={topic.title} backLabel="Library" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge * 2 }}>
        {topic.tagline ? (
          <T variant="reading" color="muted">
            {topic.tagline}
          </T>
        ) : null}

        {tracks.length > 0 ? (
          <>
            <SectionHeader title="Learning tracks" />
            {tracks.map((t) => (
              <Pressable
                key={t.id}
                testID={`track-${t.slug}`}
                accessibilityRole="button"
                accessibilityLabel={`Open track ${t.title}`}
                onPress={() => router.push({ pathname: '/track/[slug]', params: { slug: t.slug } })}
                style={{ marginBottom: space.md }}
              >
                <Card>
                  <T variant="h3">{t.title}</T>
                  <T variant="small" color="muted" style={{ marginTop: space.xs, marginBottom: space.md }}>
                    {t.description}
                  </T>
                  <ProgressBar value={t.total ? t.done / t.total : 0} label={`${t.title} progress`} />
                  <T variant="caption" color="muted" style={{ marginTop: space.sm }}>
                    {t.done} of {t.total} notes read
                  </T>
                </Card>
              </Pressable>
            ))}
          </>
        ) : null}

        <SectionHeader title="All notes" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: space.sm }}>
          <Chip label="All" selected={level === null} onPress={() => setLevel(null)} testID="level-all" />
          {LEVELS.map((l) => (
            <Chip key={l} label={LEVEL_LABEL[l]} selected={level === l} onPress={() => setLevel(level === l ? null : l)} testID={`level-${l}`} />
          ))}
        </View>
        {notes.length === 0 ? (
          <EmptyState title="Nothing at this level yet" hint="Try another level, or check back after the next update." />
        ) : (
          notes.map((n) => (
            <NoteCard key={n.id} note={n} status={status.get(n.id)} onPress={(note) => router.push({ pathname: '/note/[slug]', params: { slug: note.slug } })} />
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

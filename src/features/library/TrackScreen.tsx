import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';

import type { StepStatus } from '@/data/libraryTypes';
import { Icon, type IconName } from '@/features/common/Icon';
import { ScreenHeader } from '@/features/common/ScreenHeader';
import { T } from '@/features/common/Typography';
import { Button, Card, EmptyState, ErrorState, ProgressBar, Screen } from '@/features/common/ui';
import { useQuery } from '@/features/common/useQuery';
import { useTheme } from '@/features/settings/theme';
import { getRepos } from '@/store/repos';

import { LevelBadge } from './NoteCard';

const STATUS_ICON: Record<StepStatus, IconName> = { new: 'circle', reading: 'disc', done: 'check-circle' };
const STATUS_LABEL: Record<StepStatus, string> = { new: 'Not started', reading: 'In progress', done: 'Read' };

/** A learning track: the notes in order, with where you are. */
export default function TrackScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const { space } = useTheme();
  const { data, error, reload } = useQuery(() => {
    const lib = getRepos().library;
    const track = lib.track(slug);
    if (!track) return { track: null };
    return { track, steps: lib.trackSteps(track.id), topic: lib.topic(track.topic) };
  }, slug);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;
  if (!data.track) {
    return (
      <Screen>
        <ScreenHeader />
        <EmptyState title="Track not found" />
      </Screen>
    );
  }
  const { track, steps, topic } = data;
  const next = steps.find((s) => s.status !== 'done') ?? null;
  const open = (s: { slug: string }) => router.push({ pathname: '/note/[slug]', params: { slug: s.slug } });

  return (
    <Screen>
      <ScreenHeader eyebrow={`Track${topic ? ` \u00B7 ${topic.title}` : ''}`} title={track.title} backLabel={topic?.title ?? 'Back'} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge * 2 }}>
        <T variant="reading" color="muted">
          {track.description}
        </T>
        <View style={{ marginTop: space.lg }}>
          <ProgressBar value={track.total ? track.done / track.total : 0} label="Track progress" />
          <T variant="caption" color="muted" style={{ marginTop: space.sm }}>
            {track.done} of {track.total} notes read
          </T>
        </View>
        {next ? (
          <Button label={track.done === 0 && next.status === 'new' ? 'Start the track' : `Continue: ${next.title}`} onPress={() => open(next)} style={{ marginTop: space.lg }} testID="track-continue" />
        ) : (
          <Card style={{ marginTop: space.lg }}>
            <T variant="h3" accessibilityRole="header">Track complete</T>
            <T variant="small" color="muted" style={{ marginTop: space.xs }}>
              You have read every note. Revisit any of them whenever you like.
            </T>
          </Card>
        )}

        <View style={{ marginTop: space.xxl }}>
          {steps.map((s, i) => (
            <Pressable
              key={s.noteId}
              testID={`step-${s.slug}`}
              accessibilityRole="button"
              accessibilityLabel={`${i + 1}. ${s.title}. ${STATUS_LABEL[s.status]}`}
              onPress={() => open(s)}
              style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, minHeight: 56 }}
            >
              <Icon name={STATUS_ICON[s.status]} size={22} color={s.status === 'new' ? 'muted' : 'accent'} />
              <View style={{ flex: 1, marginLeft: space.md }}>
                <T variant="bodyStrong">{s.title}</T>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: space.xs }}>
                  <LevelBadge level={s.level} />
                  <T variant="caption" color="muted" style={{ marginLeft: space.md }}>
                    {s.readMinutes} min
                  </T>
                </View>
              </View>
              <Icon name="chevron-right" size={20} color="muted" />
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </Screen>
  );
}

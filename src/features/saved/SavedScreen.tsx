import { Pressable, ScrollView, View } from 'react-native';

import type { TargetType } from '@/data/libraryTypes';
import type { SavedEntry } from '@/data/savedRepo';
import { Icon, type IconName } from '@/features/common/Icon';
import { T } from '@/features/common/Typography';
import { Button, Card, EmptyState, ErrorState, Screen, SectionHeader } from '@/features/common/ui';
import { useNav } from '@/features/common/useNav';
import { useQuery } from '@/features/common/useQuery';
import { NoteCard } from '@/features/library/NoteCard';
import { useTheme } from '@/features/settings/theme';
import { getRepos } from '@/store/repos';
import { useRouter } from 'expo-router';

const TYPE_ICON: Record<TargetType, IconName> = { note: 'file-text', book: 'book', quote: 'message-square', item: 'terminal' };
const TYPE_LABEL: Record<TargetType, string> = { note: 'Note', book: 'Book', quote: 'Quote', item: 'Command' };

/** Everything that is yours: saved things, your own notes, notes on things, collections, recent reading. */
export default function SavedScreen() {
  const nav = useNav();
  const router = useRouter();
  const { space } = useTheme();
  const { data, error, reload } = useQuery(() => {
    const repos = getRepos();
    return {
      saved: repos.saved.saved(),
      mine: repos.library.userNotes(),
      annotations: repos.saved.allAnnotations(),
      collections: repos.collections.list(),
      recent: repos.library.recentNotes(6),
    };
  });

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;
  const { saved, mine, annotations, collections, recent } = data;

  function openSaved(e: SavedEntry) {
    const { library, reference } = getRepos();
    if (e.type === 'note') {
      const n = library.noteById(e.id);
      if (n) nav.note(n);
    } else if (e.type === 'book') {
      const b = reference.bookById(e.id);
      if (b) nav.book(b);
    } else if (e.type === 'quote') nav.quotes({ id: e.id });
    else nav.item({ id: e.id });
  }

  function openAnnotation(type: TargetType, id: number) {
    openSaved({ type, id, title: '', subtitle: '', savedAt: 0 });
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge * 2 }}>
        <T variant="display" accessibilityRole="header" style={{ marginTop: space.md }}>
          Saved
        </T>

        <SectionHeader title="Saved for later" />
        {saved.length === 0 ? (
          <EmptyState title="Nothing saved yet" hint="Tap the bookmark on any note, book, quote or command and it waits for you here." />
        ) : (
          saved.map((e) => (
            <Pressable key={`${e.type}-${e.id}`} testID={`saved-${e.type}-${e.id}`} accessibilityRole="button" accessibilityLabel={`${TYPE_LABEL[e.type]}: ${e.title}`} onPress={() => openSaved(e)} style={{ marginBottom: space.sm }}>
              <Card style={{ flexDirection: 'row', alignItems: 'center', padding: space.md + 2 }}>
                <Icon name={TYPE_ICON[e.type]} size={20} color="accent" />
                <View style={{ flex: 1, marginLeft: space.md }}>
                  <T variant="bodyStrong" numberOfLines={2}>
                    {e.title}
                  </T>
                  <T variant="caption" color="muted" numberOfLines={1}>
                    {TYPE_LABEL[e.type]}
                    {e.subtitle ? ` \u00B7 ${e.subtitle}` : ''}
                  </T>
                </View>
              </Card>
            </Pressable>
          ))
        )}

        <SectionHeader title="My notes" />
        {mine.map((n) => (
          <NoteCard key={n.id} note={n} onPress={nav.note} />
        ))}
        {mine.length === 0 ? (
          <T variant="small" color="muted" style={{ marginBottom: space.md }}>
            Your own notes live here. They stay on this phone and are included in backups.
          </T>
        ) : null}
        <Button label="Write a note" variant="secondary" onPress={() => router.push('/mynote/edit')} testID="new-my-note" style={{ alignSelf: 'flex-start' }} />

        {annotations.length > 0 ? (
          <>
            <SectionHeader title="Your notes on things" />
            {annotations.slice(0, 10).map((a) => (
              <Pressable key={a.id} testID={`annotation-${a.id}`} accessibilityRole="button" accessibilityLabel={`Your note on ${a.targetTitle}`} onPress={() => openAnnotation(a.targetType, a.targetId)} style={{ marginBottom: space.sm }}>
                <Card style={{ padding: space.md + 2 }}>
                  <T variant="body" numberOfLines={3}>
                    {a.body}
                  </T>
                  <T variant="caption" color="muted" style={{ marginTop: space.xs }} numberOfLines={1}>
                    on {a.targetTitle}
                  </T>
                </Card>
              </Pressable>
            ))}
          </>
        ) : null}

        <SectionHeader title="Collections" />
        <Pressable testID="open-collections" accessibilityRole="button" accessibilityLabel={`Collections, ${collections.length}`} onPress={() => router.push('/collections')}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', padding: space.md + 2 }}>
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">Your collections</T>
              <T variant="caption" color="muted">
                {collections.length === 0 ? 'Group commands you use together' : collections.map((c) => c.name).slice(0, 3).join(', ')}
              </T>
            </View>
            <Icon name="chevron-right" size={20} color="muted" />
          </Card>
        </Pressable>

        {recent.length > 0 ? (
          <>
            <SectionHeader title="Recently read" />
            {recent.map((n) => (
              <NoteCard key={n.id} note={n} onPress={nav.note} />
            ))}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

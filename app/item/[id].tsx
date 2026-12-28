import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';

import { CollectionPicker } from '@/features/collections/CollectionPicker';
import { T } from '@/features/common/Typography';
import { Button, Chip, EmptyState, ErrorState, Screen } from '@/features/common/ui';
import { ScreenHeader } from '@/features/common/ScreenHeader';
import { useQuery } from '@/features/common/useQuery';
import { CodeStrip } from '@/features/items/CodeStrip';
import { NoteCard } from '@/features/library/NoteCard';
import { BookmarkButton } from '@/features/saved/BookmarkButton';
import { MyNotes } from '@/features/saved/MyNotes';
import { useTheme } from '@/features/settings/theme';
import { useCopy } from '@/store/copy';
import { useLibrary } from '@/store/library';
import { getRepos } from '@/store/repos';
import { useToast } from '@/store/toast';

export function formatLastUsed(ts: number | null, now = Date.now()): string {
  if (!ts) return 'Never copied';
  const mins = Math.floor((now - ts) / 60000);
  if (mins < 1) return 'Last used just now';
  if (mins < 60) return `Last used ${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Last used ${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `Last used ${days} d ago`;
  return `Last used ${new Date(ts).toISOString().slice(0, 10)}`;
}

export default function ItemDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const itemId = Number(id);
  const router = useRouter();
  const { space } = useTheme();
  const bump = useLibrary((s) => s.bump);
  const requestCopy = useCopy((s) => s.requestCopy);
  const [picking, setPicking] = useState(false);
  const { data, error, reload } = useQuery(() => {
    const repos = getRepos();
    const item = repos.items.get(itemId);
    return {
      item,
      packName: item?.packId ? (repos.packs.get(item.packId)?.name ?? null) : null,
      notes: item ? repos.library.notesForItem(item) : [],
      collections: repos.collections.list(),
      memberIds: repos.collections.forItem(itemId).map((c) => c.id),
    };
  }, itemId);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (data === undefined) return null;
  const { item, packName, notes, collections, memberIds } = data;
  if (item === null) {
    return (
      <Screen>
        <ScreenHeader />
        <EmptyState title="Item not found" hint="It may have been deleted." />
      </Screen>
    );
  }

  function togglePin() {
    getRepos().items.setPinned(item!.id, !item!.pinned);
    bump();
  }

  function confirmDelete() {
    Alert.alert('Delete item?', `"${item!.title}" will be removed from this device.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          getRepos().items.remove(item!.id);
          bump();
          useToast.getState().show('Deleted');
          router.back();
        },
      },
    ]);
  }

  return (
    <Screen>
      <ScreenHeader eyebrow={packName ?? 'Your command'} right={<BookmarkButton type="item" id={item.id} />} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge * 2 }}>
        <T variant="h1" accessibilityRole="header">
          {item.title}
        </T>
        <View style={[styles.meta, { marginTop: space.sm }]}>
          <Chip label={item.type} />
          {item.language ? <Chip label={item.language} /> : null}
          {item.source !== 'user' ? <Chip label={`from ${item.source}`} /> : null}
        </View>

        {item.description ? (
          <T variant="reading" style={{ marginTop: space.md }}>
            {item.description}
          </T>
        ) : null}

        <View style={{ marginTop: space.lg }}>
          <CodeStrip code={item.body} language={item.language} prompt={item.type === 'command' && !item.body.includes('\n')} selectable />
        </View>
        <Button label="Copy" onPress={() => requestCopy(item)} testID="copy-button" style={{ marginTop: space.lg }} />

        {item.tags.length > 0 ? (
          <View style={[styles.meta, { marginTop: space.lg }]}>
            {item.tags.map((t) => (
              <Chip key={t} label={`#${t}`} onPress={() => router.push({ pathname: '/library', params: { q: t } })} />
            ))}
          </View>
        ) : null}

        <T variant="small" color="muted" style={{ marginTop: space.md }}>
          {formatLastUsed(item.lastUsedAt)} · copied {item.useCount} {item.useCount === 1 ? 'time' : 'times'}
        </T>

        {notes.length > 0 ? (
          <View style={{ marginTop: space.xxl }}>
            <T variant="h3" accessibilityRole="header" style={{ marginBottom: space.md }}>
              Understand it
            </T>
            {notes.map((n) => (
              <NoteCard key={n.id} note={n} onPress={(note) => router.push({ pathname: '/note/[slug]', params: { slug: note.slug } })} />
            ))}
          </View>
        ) : null}

        <MyNotes type="item" id={item.id} />

        <View style={[styles.actions, { marginTop: space.xxl, gap: space.sm }]}>
          <Button label={item.pinned ? 'Unpin' : 'Pin'} variant="secondary" onPress={togglePin} style={styles.action} testID="pin-button" />
          <Button label="Collections" variant="secondary" onPress={() => setPicking(true)} style={styles.action} testID="collections-button" />
          <Button label="Edit" variant="secondary" onPress={() => router.push({ pathname: '/item/edit', params: { id: String(item.id) } })} style={styles.action} />
          <Button label="Delete" variant="danger" onPress={confirmDelete} style={styles.action} />
        </View>
      </ScrollView>
      <CollectionPicker
        visible={picking}
        collections={collections}
        memberIds={memberIds}
        onToggle={(c, isMember) => {
          const repo = getRepos().collections;
          if (isMember) repo.removeItem(c.id, item.id);
          else repo.addItem(c.id, item.id);
          bump();
        }}
        onCreate={(name) => {
          const repo = getRepos().collections;
          const c = repo.create(name);
          repo.addItem(c.id, item.id);
          bump();
        }}
        onClose={() => setPicking(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  meta: { flexDirection: 'row', flexWrap: 'wrap' },
  actions: { flexDirection: 'row', flexWrap: 'wrap' },
  action: { flexGrow: 1, minWidth: '45%' },
});

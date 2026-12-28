import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, View } from 'react-native';

import type { ItemType } from '@/data/types';
import { ScreenHeader } from '@/features/common/ScreenHeader';
import { T } from '@/features/common/Typography';
import { Chip, EmptyState, ErrorState, Screen } from '@/features/common/ui';
import { useNav } from '@/features/common/useNav';
import { useQuery } from '@/features/common/useQuery';
import { ItemCard } from '@/features/items/ItemCard';
import { useTheme } from '@/features/settings/theme';
import { useCopy } from '@/store/copy';
import { getRepos } from '@/store/repos';

const TYPE_LABEL: Record<ItemType, string> = { command: 'Commands', snippet: 'Snippets', checklist: 'Checklists' };

/** A command pack: its entries as slips, filterable by type. */
export default function PackScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const nav = useNav();
  const { space } = useTheme();
  const requestCopy = useCopy((s) => s.requestCopy);
  const [type, setType] = useState<ItemType | null>(null);
  const { data, error, reload } = useQuery(() => {
    const repos = getRepos();
    const pack = repos.packs.get(Number(id));
    if (!pack) return { pack: null };
    const all = repos.items.list({}, 5000).filter((i) => i.packId === pack.id);
    return { pack, all, items: type ? all.filter((i) => i.type === type) : all };
  }, `${id}|${type}`);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;
  if (!data.pack) {
    return (
      <Screen>
        <ScreenHeader backLabel="Library" />
        <EmptyState title="Pack not found" hint="It may have been removed." />
      </Screen>
    );
  }
  const { pack, all, items } = data;
  const types = (['command', 'snippet', 'checklist'] as const).filter((t) => all.some((i) => i.type === t));

  return (
    <Screen>
      <FlatList
        data={items}
        keyExtractor={(i) => String(i.id)}
        contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge * 2 }}
        ListHeaderComponent={
          <View>
            <ScreenHeader eyebrow={`${pack.category} \u00B7 ${pack.itemCount} entries`} title={pack.name} backLabel="Library" />
            {types.length > 1 ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: space.md }}>
                <Chip label="All" selected={type === null} onPress={() => setType(null)} testID="type-all" />
                {types.map((t) => (
                  <Chip key={t} label={TYPE_LABEL[t]} selected={type === t} onPress={() => setType(type === t ? null : t)} testID={`type-${t}`} />
                ))}
              </View>
            ) : null}
            <T variant="small" color="muted" style={{ marginBottom: space.md }}>
              Tap a card to read it, or the copy button to copy it straight away.
            </T>
          </View>
        }
        renderItem={({ item }) => <ItemCard item={item} onOpen={nav.item} onCopy={requestCopy} />}
        ListEmptyComponent={<EmptyState title="Nothing of that type here" />}
      />
    </Screen>
  );
}

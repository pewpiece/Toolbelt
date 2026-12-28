import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Pressable, TextInput, View } from 'react-native';

import { ValidationError } from '@/data/validation';
import { ScreenHeader } from '@/features/common/ScreenHeader';
import { T } from '@/features/common/Typography';
import { Button, Card, EmptyState, ErrorState, Screen } from '@/features/common/ui';
import { useQuery } from '@/features/common/useQuery';
import { useTheme } from '@/features/settings/theme';
import { useLibrary } from '@/store/library';
import { getRepos } from '@/store/repos';

export default function CollectionsScreen() {
  const router = useRouter();
  const { colors, space, radius, type } = useTheme();
  const bump = useLibrary((s) => s.bump);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { data, error: loadError, reload } = useQuery(() => getRepos().collections.list());

  function create() {
    try {
      getRepos().collections.create(name);
      setName('');
      setError(null);
      bump();
    } catch (e) {
      setError(e instanceof ValidationError || e instanceof Error ? e.message : 'Could not create the collection.');
    }
  }

  function confirmDelete(id: number, label: string) {
    Alert.alert('Delete collection?', `"${label}" will be deleted. Its items stay in your library.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          getRepos().collections.remove(id);
          bump();
        },
      },
    ]);
  }

  if (loadError) return <ErrorState message={loadError} onRetry={reload} />;

  return (
    <Screen>
      <FlatList
        data={data ?? []}
        keyExtractor={(c) => String(c.id)}
        contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge * 2 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ marginBottom: space.md }}>
            <ScreenHeader eyebrow="Groups of commands" title="Collections" backLabel="Saved" />
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <TextInput
                testID="new-collection-name"
                accessibilityLabel="New collection name"
                value={name}
                onChangeText={setName}
                onSubmitEditing={create}
                placeholder="New collection name"
                placeholderTextColor={colors.muted}
                style={[type.body, { flex: 1, color: colors.text, backgroundColor: colors.surface, borderColor: colors.rule, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, minHeight: 44 }]}
              />
              <Button label="Add" onPress={create} style={{ marginLeft: space.sm }} testID="add-collection" />
            </View>
            {error ? (
              <T variant="small" color="danger" accessibilityRole="alert" style={{ marginTop: space.xs }}>
                {error}
              </T>
            ) : null}
          </View>
        }
        ListEmptyComponent={<EmptyState title="No collections yet" hint="Group items you use together, like a project or an exam topic." />}
        renderItem={({ item }) => (
          <Pressable
            testID={`collection-${item.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${item.name}, ${item.itemCount} items. Long-press to delete.`}
            onPress={() => router.push({ pathname: '/collection/[id]', params: { id: String(item.id) } })}
            onLongPress={() => confirmDelete(item.id, item.name)}
            style={{ marginBottom: space.sm }}
          >
            <Card style={{ flexDirection: 'row', alignItems: 'center', padding: space.md + 2 }}>
              <T variant="bodyStrong" style={{ flex: 1 }}>
                {item.name}
              </T>
              <T variant="caption" color="muted">
                {item.itemCount} {item.itemCount === 1 ? 'item' : 'items'}
              </T>
            </Card>
          </Pressable>
        )}
      />
    </Screen>
  );
}

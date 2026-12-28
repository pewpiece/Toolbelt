import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, TextInput, View } from 'react-native';

import type { Pack } from '@/data/types';
import { ScreenHeader } from '@/features/common/ScreenHeader';
import { T } from '@/features/common/Typography';
import { Button, Card, EmptyState, ErrorState, Screen } from '@/features/common/ui';
import { useQuery } from '@/features/common/useQuery';
import { useTheme } from '@/features/settings/theme';
import { createPackService, describeImportError, summarize } from '@/services/packs/service';
import { useLibrary } from '@/store/library';
import { getRepos } from '@/store/repos';

type Status = { tone: 'ok' | 'error'; text: string } | null;

/** Command packs: what is installed, import from a URL, update, remove. */
export default function PacksScreen() {
  const { colors, space, radius, type } = useTheme();
  const bump = useLibrary((s) => s.bump);
  const [url, setUrl] = useState('');
  const [busyId, setBusyId] = useState<number | 'import' | null>(null);
  const [status, setStatus] = useState<Status>(null);
  const { data, error, reload } = useQuery(() => getRepos().packs.list());

  async function run(id: number | 'import', job: () => Promise<string>) {
    if (busyId !== null) return;
    setBusyId(id);
    setStatus(null);
    try {
      setStatus({ tone: 'ok', text: await job() });
      bump();
    } catch (e) {
      setStatus({ tone: 'error', text: describeImportError(e) });
    } finally {
      setBusyId(null);
    }
  }

  const importUrl = () =>
    run('import', async () => {
      if (!url.trim()) throw new Error('Paste a URL to a pack (.json) or a tldr page (.md).');
      const result = await createPackService(getRepos()).importFromUrl(url);
      setUrl('');
      return summarize(result);
    });

  const update = (pack: Pack) => run(pack.id, async () => summarize(await createPackService(getRepos()).updatePack(pack.id)));

  function confirmRemove(pack: Pack) {
    Alert.alert(`Remove "${pack.name}"?`, 'Its items are deleted. Items you edited or created yourself are kept.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          getRepos().packs.remove(pack.id);
          bump();
        },
      },
    ]);
  }

  if (error) return <ErrorState message={error} onRetry={reload} />;

  return (
    <Screen>
      <FlatList
        data={data ?? []}
        keyExtractor={(p) => String(p.id)}
        contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge * 2 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ marginBottom: space.lg }}>
            <ScreenHeader eyebrow="Settings" title="Command packs" backLabel="Settings" />
            <T variant="eyebrow" color="muted" style={{ marginBottom: space.sm }}>
              Import from URL
            </T>
            <TextInput
              testID="pack-url"
              accessibilityLabel="Pack URL"
              value={url}
              onChangeText={setUrl}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              placeholder="https://.../pack.json or tldr page .md"
              placeholderTextColor={colors.muted}
              style={[type.body, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.rule, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.md, minHeight: 44 }]}
            />
            <Button label={busyId === 'import' ? 'Importing...' : 'Import'} onPress={importUrl} disabled={busyId !== null} style={{ marginTop: space.sm }} testID="pack-import" />
            {busyId !== null ? <ActivityIndicator style={{ marginTop: space.md }} color={colors.accent} /> : null}
            {status ? (
              <T variant="body" color={status.tone === 'error' ? 'danger' : 'text'} accessibilityRole="alert" style={{ marginTop: space.md }}>
                {status.text}
              </T>
            ) : null}
          </View>
        }
        ListEmptyComponent={<EmptyState title="No packs installed" hint="Starter packs install on first launch. You can also import a pack by URL above." />}
        renderItem={({ item }) => (
          <Card style={{ marginBottom: space.sm }}>
            <T variant="bodyStrong">{item.name}</T>
            <T variant="caption" color="muted" style={{ marginTop: space.xs }}>
              {item.category} · {item.itemCount} {item.itemCount === 1 ? 'item' : 'items'} · v{item.version} · {item.sourceUrl ? 'imported' : 'built-in'}
            </T>
            <View style={{ flexDirection: 'row', marginTop: space.md }}>
              {item.sourceUrl ? (
                <Button label={busyId === item.id ? 'Updating...' : 'Update'} variant="secondary" onPress={() => update(item)} disabled={busyId !== null} style={{ marginRight: space.sm }} testID={`pack-update-${item.id}`} />
              ) : null}
              <Button label="Remove" variant="secondary" onPress={() => confirmRemove(item)} disabled={busyId !== null} />
            </View>
            {item.sourceUrl ? null : (
              <T variant="caption" color="muted" style={{ marginTop: space.sm }}>
                Built-in packs are updated with the app.
              </T>
            )}
          </Card>
        )}
      />
    </Screen>
  );
}

import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { OS_NAMES, type OsName } from '@/data/libraryTypes';
import { ScreenHeader } from '@/features/common/ScreenHeader';
import { T } from '@/features/common/Typography';
import { Card, Chip, EmptyState, ErrorState, Screen, Segmented } from '@/features/common/ui';
import { useQuery } from '@/features/common/useQuery';
import { useTheme } from '@/features/settings/theme';
import { getRepos } from '@/store/repos';
import { useSettings } from '@/store/settings';

import { ShortcutRow } from './ShortcutRow';

const OS_LABEL: Record<OsName, string> = { windows: 'Windows', mac: 'Mac', linux: 'Linux' };

/** Laptop shortcuts by app, shown as keycaps for the chosen OS (remembered). */
export default function ShortcutsScreen() {
  const params = useLocalSearchParams<{ app?: string }>();
  const { space } = useTheme();
  const os = useSettings((s) => s.shortcutOs);
  const setOs = useSettings((s) => s.setShortcutOs);
  const [chosenApp, setApp] = useState<string | null>(params.app ?? null);
  const [group, setGroup] = useState<string | null>(null);

  const { data, error, reload } = useQuery(() => {
    const ref = getRepos().reference;
    const apps = ref.shortcutApps();
    const app = apps.find((a) => a.app === chosenApp) ?? apps[0] ?? null;
    return { apps, app, rows: app ? ref.shortcutsFor(app.app, group ?? undefined) : [] };
  }, `${chosenApp}|${group}`);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;
  const { apps, app, rows } = data;

  return (
    <Screen>
      <ScreenHeader eyebrow="Laptop shortcuts" title={app?.app ?? 'Shortcuts'} backLabel="Library" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge * 2 }}>
        <Segmented
          label="Operating system"
          value={os}
          onChange={setOs}
          options={OS_NAMES.map((o) => ({ value: o, label: OS_LABEL[o] }))}
        />
        {apps.length === 0 ? (
          <EmptyState title="No shortcuts yet" hint="They arrive with the content update." />
        ) : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: space.lg }}>
              {apps.map((a) => (
                <Chip
                  key={a.app}
                  label={a.app}
                  selected={a.app === app?.app}
                  onPress={() => {
                    setApp(a.app);
                    setGroup(null);
                  }}
                  testID={`app-${a.app}`}
                />
              ))}
            </ScrollView>
            {app && app.groups.length > 1 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <Chip label="All" selected={group === null} onPress={() => setGroup(null)} testID="group-all" />
                {app.groups.map((g) => (
                  <Chip key={g} label={g} selected={group === g} onPress={() => setGroup(group === g ? null : g)} testID={`group-${g}`} />
                ))}
              </ScrollView>
            ) : null}
            <Card style={{ marginTop: space.md, paddingVertical: space.xs }}>
              {rows.map((s) => (
                <ShortcutRow key={s.id} shortcut={s} os={os} />
              ))}
            </Card>
            <View style={{ marginTop: space.lg }}>
              <T variant="small" color="muted">
                On Linux, shortcuts match Windows unless the Linux keys differ. Cmd is the Mac Command key; Option is Alt.
              </T>
            </View>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

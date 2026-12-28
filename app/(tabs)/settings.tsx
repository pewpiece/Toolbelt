import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';

import { OS_NAMES, type OsName } from '@/data/libraryTypes';
import { Icon } from '@/features/common/Icon';
import { T } from '@/features/common/Typography';
import { Button, Card, Chip, Screen, Segmented } from '@/features/common/ui';
import { useTheme } from '@/features/settings/theme';
import { backupFileName, createBackupJson, describeRestore, restoreBackup } from '@/services/backup';
import { pickBackupText, shareBackup } from '@/services/backupIO';
import { useLibrary } from '@/store/library';
import { getRepos } from '@/store/repos';
import { FONT_SIZES, useSettings, type ThemeMode } from '@/store/settings';

type Status = { tone: 'ok' | 'error'; text: string } | null;

const THEMES: { mode: ThemeMode; label: string }[] = [
  { mode: 'system', label: 'System' },
  { mode: 'paper', label: 'Paper' },
  { mode: 'ink', label: 'Ink' },
  { mode: 'sepia', label: 'Sepia' },
];
const OS_LABEL: Record<OsName, string> = { windows: 'Windows', mac: 'Mac', linux: 'Linux' };

export default function Settings() {
  const { space } = useTheme();
  const router = useRouter();
  const { themeMode, fontSize, shortcutOs, setThemeMode, setFontSize, setShortcutOs } = useSettings();
  const bump = useLibrary((s) => s.bump);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  async function guarded(job: () => Promise<string | null>) {
    if (busy) return;
    setBusy(true);
    setStatus(null);
    try {
      const text = await job();
      if (text) setStatus({ tone: 'ok', text });
    } catch (e) {
      setStatus({ tone: 'error', text: e instanceof Error ? e.message : 'Something went wrong.' });
    } finally {
      setBusy(false);
    }
  }

  const exportLibrary = () =>
    guarded(async () => {
      const result = await shareBackup(createBackupJson(getRepos()), backupFileName());
      return result === 'unavailable' ? 'Sharing is not available on this device.' : 'Backup ready. Choose where to save it.';
    });

  const importLibrary = () =>
    guarded(async () => {
      const text = await pickBackupText();
      if (text === null) return null;
      const choice = await askMode();
      if (choice === null) return 'Import cancelled. Nothing was changed.';
      const summary = restoreBackup(getRepos(), text, choice);
      bump();
      return describeRestore(summary);
    });

  const link = (testID: string, title: string, hint: string, to: string) => (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title} onPress={() => router.push(to as never)} style={{ marginBottom: space.sm }}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', padding: space.md + 2 }}>
        <View style={{ flex: 1 }}>
          <T variant="bodyStrong">{title}</T>
          <T variant="caption" color="muted">
            {hint}
          </T>
        </View>
        <Icon name="chevron-right" size={20} color="muted" />
      </Card>
    </Pressable>
  );

  const label = (t: string) => (
    <T variant="eyebrow" color="muted" accessibilityRole="header" style={{ marginTop: space.xxl, marginBottom: space.sm }}>
      {t}
    </T>
  );

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge * 2 }}>
        <T variant="display" accessibilityRole="header" style={{ marginTop: space.md }}>
          Settings
        </T>

        {label('Theme')}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {THEMES.map((t) => (
            <Chip key={t.mode} label={t.label} selected={themeMode === t.mode} onPress={() => setThemeMode(t.mode)} testID={`theme-${t.mode}`} />
          ))}
        </View>
        <T variant="caption" color="muted">
          Paper is light, Ink is dark, Sepia is a warm reading theme. System follows your phone.
        </T>

        {label('Text size')}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {FONT_SIZES.map((n) => (
            <Chip key={n} label={String(n)} selected={fontSize === n} onPress={() => setFontSize(n)} testID={`font-${n}`} />
          ))}
        </View>
        <Card style={{ marginTop: space.sm }}>
          <T variant="reading">Plain words, set in a serif made for reading.</T>
          <T variant="code" color="muted" style={{ marginTop: space.xs }}>
            git status -sb
          </T>
        </Card>

        {label('Laptop shortcuts')}
        <Segmented label="Operating system for shortcuts" value={shortcutOs} onChange={setShortcutOs} options={OS_NAMES.map((o) => ({ value: o, label: OS_LABEL[o] }))} />

        {label('Library')}
        {link('open-packs', 'Command packs', 'Update, import from a URL, remove', '/packs')}
        {link('open-glossary', 'Glossary', 'Plain-English meanings of the jargon', '/glossary')}
        {link('open-collections-settings', 'Collections', 'Groups of commands you use together', '/collections')}

        {label('Backup')}
        <T variant="small" color="muted" style={{ marginBottom: space.md }}>
          Export your own things (commands, notes, saved items, collections, reading progress) to a JSON file, or restore one. Built-in notes, books and quotes come with the app.
        </T>
        <Button label="Export library (JSON)" onPress={exportLibrary} disabled={busy} testID="export" />
        <Button label="Import library (JSON)" variant="secondary" onPress={importLibrary} disabled={busy} style={{ marginTop: space.sm }} testID="import" />
        {status ? (
          <T variant="body" color={status.tone === 'error' ? 'danger' : 'text'} accessibilityRole="alert" style={{ marginTop: space.md }}>
            {status.text}
          </T>
        ) : null}

        {label('About')}
        <T variant="small" color="muted">
          DevCheat {Constants.expoConfig?.version ?? ''}. Everything stays on this device: no account, no tracking.
        </T>
      </ScrollView>
    </Screen>
  );
}

/** Asks how to apply a backup. Resolves to null when the user cancels. */
function askMode(): Promise<'merge' | 'replace' | null> {
  return new Promise((resolve) => {
    Alert.alert(
      'Import backup',
      'Merge adds what is missing and keeps your current data. Replace deletes your own things on this device first.',
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
        { text: 'Merge', onPress: () => resolve('merge') },
        {
          text: 'Replace all',
          style: 'destructive',
          onPress: () =>
            Alert.alert('Replace everything?', 'All of your own commands, notes, collections and saved items on this device will be deleted.', [
              { text: 'Cancel', style: 'cancel', onPress: () => resolve(null) },
              { text: 'Replace', style: 'destructive', onPress: () => resolve('replace') },
            ]),
        },
      ],
      { cancelable: true, onDismiss: () => resolve(null) },
    );
  });
}

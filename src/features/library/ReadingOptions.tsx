import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { T } from '@/features/common/Typography';
import { Button, Chip } from '@/features/common/ui';
import { useTheme } from '@/features/settings/theme';
import { scrim } from '@/features/settings/tokens';
import { FONT_SIZES, useSettings, type ThemeMode } from '@/store/settings';

const THEMES: { mode: ThemeMode; label: string }[] = [
  { mode: 'paper', label: 'Paper' },
  { mode: 'sepia', label: 'Sepia' },
  { mode: 'ink', label: 'Ink' },
  { mode: 'system', label: 'System' },
];

/** Quick theme and text-size controls for the reader. They are the same global settings as in Settings. */
export function ReadingOptions({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors, space, radius } = useTheme();
  const { themeMode, fontSize, setThemeMode, setFontSize } = useSettings();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} accessibilityLabel="Close" accessibilityRole="button" />
      <View style={[styles.sheet, { backgroundColor: colors.surface, borderTopLeftRadius: radius.lg + 4, borderTopRightRadius: radius.lg + 4, padding: space.xl }]}>
        <T variant="h3" accessibilityRole="header">
          Reading
        </T>
        <T variant="eyebrow" color="muted" style={{ marginTop: space.lg, marginBottom: space.sm }}>
          Theme
        </T>
        <View style={styles.row}>
          {THEMES.map((t) => (
            <Chip key={t.mode} label={t.label} selected={themeMode === t.mode} onPress={() => setThemeMode(t.mode)} testID={`reading-theme-${t.mode}`} />
          ))}
        </View>
        <T variant="eyebrow" color="muted" style={{ marginTop: space.md, marginBottom: space.sm }}>
          Text size
        </T>
        <View style={styles.row}>
          {FONT_SIZES.map((n) => (
            <Chip key={n} label={String(n)} selected={fontSize === n} onPress={() => setFontSize(n)} testID={`reading-size-${n}`} />
          ))}
        </View>
        <Button label="Done" variant="secondary" onPress={onClose} style={{ marginTop: space.lg }} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: scrim },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  row: { flexDirection: 'row', flexWrap: 'wrap' },
});

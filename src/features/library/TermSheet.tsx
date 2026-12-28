import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { T } from '@/features/common/Typography';
import { Button } from '@/features/common/ui';
import { useTheme } from '@/features/settings/theme';
import { scrim } from '@/features/settings/tokens';

/** Bottom sheet with one glossary definition. */
export function TermSheet({ term, definition, onClose }: { term: string | null; definition: string | null; onClose: () => void }) {
  const { colors, space, radius } = useTheme();
  return (
    <Modal visible={term !== null} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} accessibilityLabel="Close" accessibilityRole="button" />
      <View style={[styles.sheet, { backgroundColor: colors.surface, borderTopLeftRadius: radius.lg + 4, borderTopRightRadius: radius.lg + 4, padding: space.xl }]}>
        <T variant="eyebrow" color="accent">
          Glossary
        </T>
        <T variant="h2" style={{ marginTop: space.xs }}>
          {term}
        </T>
        <T variant="reading" style={{ marginTop: space.sm, marginBottom: space.lg }}>
          {definition ?? 'No definition yet.'}
        </T>
        <Button label="Got it" variant="secondary" onPress={onClose} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: scrim },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0 },
});

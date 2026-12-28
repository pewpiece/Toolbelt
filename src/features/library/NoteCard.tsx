import { Pressable, StyleSheet, View } from 'react-native';

import type { Level, Note } from '@/data/libraryTypes';
import { Card } from '@/features/common/ui';
import { T } from '@/features/common/Typography';
import { useTheme } from '@/features/settings/theme';

const LEVEL_LABEL: Record<Level, string> = { basics: 'Basics', intermediate: 'Intermediate', advanced: 'Advanced' };
const LEVEL_DOTS: Record<Level, number> = { basics: 1, intermediate: 2, advanced: 3 };

/** Three dots, filled up to the level. The word is always shown beside it (colour is not the only signal). */
export function LevelBadge({ level }: { level: Level }) {
  const { colors, space } = useTheme();
  return (
    <View style={styles.badge} accessibilityLabel={LEVEL_LABEL[level]}>
      {[1, 2, 3].map((n) => (
        <View
          key={n}
          style={{ width: 6, height: 6, borderRadius: 3, marginRight: space.xs - 1, backgroundColor: n <= LEVEL_DOTS[level] ? colors.accent : colors.rule }}
        />
      ))}
      <T variant="caption" color="muted" style={{ marginLeft: 2 }}>
        {LEVEL_LABEL[level]}
      </T>
    </View>
  );
}

export function NoteCard({ note, onPress, status }: { note: Note; onPress: (note: Note) => void; status?: 'new' | 'reading' | 'done' }) {
  const { space } = useTheme();
  return (
    <Pressable testID={`note-${note.slug}`} accessibilityRole="button" accessibilityLabel={`Read ${note.title}`} onPress={() => onPress(note)} style={{ marginBottom: space.md }}>
      <Card>
        <View style={styles.row}>
          <LevelBadge level={note.level} />
          <T variant="caption" color="muted">
            {status === 'done' ? '\u2713 Read \u00B7 ' : ''}
            {note.readMinutes} min
          </T>
        </View>
        <T variant="h3" style={{ marginTop: space.sm }}>
          {note.title}
        </T>
        {note.summary ? (
          <T variant="small" color="muted" numberOfLines={2} style={{ marginTop: space.xs }}>
            {note.summary}
          </T>
        ) : null}
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});

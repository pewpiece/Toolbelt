import { Pressable, StyleSheet, View } from 'react-native';

import type { Item } from '@/data/types';
import { T } from '@/features/common/Typography';
import { useTheme } from '@/features/settings/theme';
import { entryRule } from '@/features/settings/tokens';

import { CodeStrip } from './CodeStrip';

const LABEL = { command: 'Command', snippet: 'Snippet', checklist: 'Checklist' } as const;

/** A command "slip": coloured left rule by type, title, one plain-English line, then the terminal strip. */
export function ItemCard({
  item,
  onOpen,
  onCopy,
  onLongPress,
}: {
  item: Item;
  onOpen: (item: Item) => void;
  onCopy: (item: Item) => void;
  onLongPress?: (item: Item) => void;
}) {
  const { colors, radius, space } = useTheme();
  const rule = item.type === 'command' ? colors.accent : entryRule[item.type];
  return (
    <Pressable
      testID={`item-${item.id}`}
      accessibilityRole="button"
      accessibilityLabel={`Open ${item.title}`}
      onPress={() => onOpen(item)}
      onLongPress={onLongPress ? () => onLongPress(item) : undefined}
      style={[
        styles.slip,
        {
          backgroundColor: colors.surface,
          borderColor: colors.rule,
          borderLeftColor: rule,
          borderTopLeftRadius: radius.xs,
          borderBottomLeftRadius: radius.xs,
          borderTopRightRadius: radius.lg - 2,
          borderBottomRightRadius: radius.lg - 2,
          padding: space.md + 2,
          marginBottom: space.md,
        },
      ]}
    >
      <View style={styles.top}>
        <T variant="bodyStrong" style={styles.flex} numberOfLines={2}>
          {item.pinned ? '\u2605 ' : ''}
          {item.title}
        </T>
        <T variant="eyebrow" color="muted" style={{ fontSize: 10, marginLeft: space.sm }}>
          {LABEL[item.type]}
        </T>
      </View>
      {item.description ? (
        <T variant="small" color="muted" numberOfLines={2} style={{ marginTop: space.xs, marginBottom: space.sm }}>
          {item.description}
        </T>
      ) : (
        <View style={{ height: space.sm }} />
      )}
      {item.type === 'checklist' ? (
        <T variant="small" numberOfLines={3}>
          {item.body
            .split('\n')
            .slice(0, 3)
            .map((l) => l.replace(/^\[ \]/, '\u2610').replace(/^\[x\]/i, '\u2611'))
            .join('\n')}
        </T>
      ) : (
        <CodeStrip
          code={item.body}
          language={item.language}
          prompt={item.type === 'command' && !item.body.includes('\n')}
          maxLines={4}
          onCopy={() => onCopy(item)}
          copyLabel={`Copy ${item.title}`}
          copyTestID={`copy-${item.id}`}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  slip: { borderWidth: StyleSheet.hairlineWidth, borderLeftWidth: 4 },
  top: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  flex: { flex: 1 },
});

import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/features/common/Icon';
import { useTheme } from '@/features/settings/theme';
import { tokenize } from '@/services/highlight';

/**
 * The terminal strip: always dark, whatever the theme, so code reads the same everywhere.
 * `maxLines` shortens it in lists; the detail screen shows everything.
 */
export function CodeStrip({
  code,
  language,
  prompt,
  maxLines,
  onCopy,
  copyLabel = 'Copy',
  copyTestID,
  selectable,
}: {
  code: string;
  language?: string | null;
  /** Show a `$` before the line (single-line commands). */
  prompt?: boolean;
  maxLines?: number;
  onCopy?: () => void;
  copyLabel?: string;
  copyTestID?: string;
  selectable?: boolean;
}) {
  const { colors, radius, space, type } = useTheme();
  const lines = code.split('\n');
  const shown = maxLines && lines.length > maxLines ? lines.slice(0, maxLines).join('\n') + '\n…' : code;
  const tokens = tokenize(shown, language);
  return (
    <View style={[styles.box, { backgroundColor: colors.codeBg, borderRadius: radius.md, padding: space.md, paddingRight: onCopy ? space.huge - 2 : space.md }]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Text selectable={selectable} testID="code-body" style={[type.code, { color: colors.token.plain }]}>
          {prompt ? <Text style={{ color: colors.token.prompt }}>{'$ '}</Text> : null}
          {tokens.map((t, i) => (
            <Text
              key={i}
              style={
                t.kind === 'placeholder'
                  ? { color: colors.token.placeholder, backgroundColor: 'rgba(235,203,128,0.16)' }
                  : { color: colors.token[t.kind] }
              }
            >
              {t.text}
            </Text>
          ))}
        </Text>
      </ScrollView>
      {onCopy ? (
        <Pressable
          testID={copyTestID}
          accessibilityRole="button"
          accessibilityLabel={copyLabel}
          hitSlop={space.sm}
          onPress={onCopy}
          style={[styles.copy, { top: space.sm, right: space.sm, borderRadius: radius.md - 2 }]}
        >
          <Icon name="copy" size={16} color="#CFD6E2" />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { position: 'relative' },
  copy: { position: 'absolute', width: 32, height: 32, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)' },
});

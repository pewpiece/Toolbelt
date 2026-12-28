import { StyleSheet, View } from 'react-native';

import { T } from '@/features/common/Typography';
import { useTheme } from '@/features/settings/theme';
import { parseKeys } from '@/services/content/validate';

const SPOKEN: Record<string, string> = { Up: 'up arrow', Down: 'down arrow', Left: 'left arrow', Right: 'right arrow', Plus: 'plus', Minus: 'minus', Cmd: 'command' };

/** Keys as keycaps. "Ctrl+Shift+P" is one chord; "Ctrl+K Z" is two chords one after the other. */
export function Keys({ keys }: { keys: string }) {
  const { colors, space, radius, fonts } = useTheme();
  const chords = parseKeys(keys);
  const spoken = chords.map((c) => c.map((k) => SPOKEN[k] ?? k).join(' plus ')).join(', then ');
  return (
    <View style={styles.row} accessible accessibilityLabel={spoken}>
      {chords.map((chord, ci) => (
        <View key={ci} style={styles.row}>
          {ci > 0 ? (
            <T variant="caption" color="muted" style={{ marginHorizontal: space.xs }}>
              then
            </T>
          ) : null}
          {chord.map((k, ki) => (
            <View key={ki} style={styles.row}>
              {ki > 0 ? (
                <T variant="caption" color="muted" style={{ marginHorizontal: 2 }}>
                  +
                </T>
              ) : null}
              <View
                style={{
                  minWidth: 28,
                  paddingHorizontal: space.sm,
                  paddingVertical: 3,
                  borderRadius: radius.md - 3,
                  backgroundColor: colors.surface,
                  borderColor: colors.rule,
                  borderWidth: 1,
                  borderBottomWidth: 3,
                  alignItems: 'center',
                }}
              >
                <T variant="caption" style={{ fontFamily: fonts.mono }}>
                  {SYMBOL[k] ?? k}
                </T>
              </View>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

const SYMBOL: Record<string, string> = { Up: '\u2191', Down: '\u2193', Left: '\u2190', Right: '\u2192', Plus: '+', Minus: '\u2212' };

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' } });

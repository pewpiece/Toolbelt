import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/features/settings/theme';
import { useToast } from '@/store/toast';

import { T } from './Typography';

export function ToastHost() {
  const { message, tone, seq, hide } = useToast();
  const { colors, space, radius } = useTheme();

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(hide, 1800);
    return () => clearTimeout(t);
  }, [message, seq, hide]);

  if (!message) return null;
  return (
    <View pointerEvents="none" style={[styles.wrap, { bottom: space.huge + space.xxl + space.sm }]}>
      <View
        accessibilityLiveRegion="polite"
        style={{ backgroundColor: tone === 'error' ? colors.danger : colors.text, paddingVertical: space.md - 2, paddingHorizontal: space.xl - 2, borderRadius: radius.pill, maxWidth: '88%' }}
      >
        <T variant="body" style={{ color: colors.bg }}>
          {message}
        </T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' } });

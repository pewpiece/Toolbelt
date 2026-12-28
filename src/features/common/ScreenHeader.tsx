import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '@/features/settings/theme';

import { Icon } from './Icon';
import { T } from './Typography';

/** Back link, optional eyebrow, title and a right-hand slot. Shared by every pushed screen. */
export function ScreenHeader({
  title,
  eyebrow,
  backLabel = 'Back',
  right,
}: {
  title?: string;
  eyebrow?: string;
  backLabel?: string;
  right?: ReactNode;
}) {
  const router = useRouter();
  const { space, hit } = useTheme();
  return (
    <View style={{ paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.md }}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          testID="back"
          hitSlop={space.md}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          style={[styles.back, { minHeight: hit }]}
        >
          <Icon name="chevron-left" size={22} color="muted" />
          <T variant="small" color="muted">
            {backLabel}
          </T>
        </Pressable>
        {right ? <View style={styles.right}>{right}</View> : null}
      </View>
      {eyebrow ? (
        <T variant="eyebrow" color="accent" style={{ marginTop: space.xs }}>
          {eyebrow}
        </T>
      ) : null}
      {title ? (
        <T variant="h1" accessibilityRole="header" style={{ marginTop: space.xs }}>
          {title}
        </T>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { flexDirection: 'row', alignItems: 'center' },
  right: { flexDirection: 'row', alignItems: 'center' },
});

import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/features/settings/theme';

import { T } from './Typography';

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  style,
  testID,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { colors, radius, space, hit } = useTheme();
  const bg =
    variant === 'primary' ? colors.accent : variant === 'danger' ? colors.danger : variant === 'ghost' ? 'transparent' : colors.sunken;
  const fg = variant === 'primary' || variant === 'danger' ? 'onAccent' : variant === 'ghost' ? 'accent' : 'text';
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, minHeight: hit, borderRadius: radius.md, paddingHorizontal: space.lg, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      <T variant="label" color={fg}>
        {label}
      </T>
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  testID,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  testID?: string;
}) {
  const { colors, radius, space } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={label}
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      hitSlop={{ top: 8, bottom: 8 }}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.accent : colors.sunken,
          borderRadius: radius.pill,
          paddingVertical: space.xs + 2,
          paddingHorizontal: space.md,
          marginRight: space.sm,
          marginBottom: space.xs + 2,
        },
      ]}
    >
      <T variant="caption" color={selected ? 'onAccent' : 'muted'}>
        {label}
      </T>
    </Pressable>
  );
}

/** One-of-n switch, e.g. Windows / Mac / Linux. */
export function Segmented<V extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: V; label: string }[];
  value: V;
  onChange: (v: V) => void;
  label: string;
}) {
  const { colors, radius, space, hit } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', backgroundColor: colors.sunken, borderRadius: radius.md, padding: 3, alignSelf: 'flex-start' }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            testID={`seg-${o.value}`}
            accessibilityRole="radio"
            accessibilityLabel={o.label}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={{ minHeight: hit, paddingHorizontal: space.lg, borderRadius: radius.md - 2, justifyContent: 'center', backgroundColor: on ? colors.surface : 'transparent' }}
          >
            <T variant={on ? 'bodyStrong' : 'body'} color={on ? 'text' : 'muted'}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A surface with a hairline border, like paper on paper. */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors, radius, space } = useTheme();
  return (
    <View
      style={[
        { backgroundColor: colors.surface, borderColor: colors.rule, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: space.lg },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function SectionHeader({ title, actionLabel, onAction }: { title: string; actionLabel?: string; onAction?: () => void }) {
  const { space } = useTheme();
  return (
    <View style={[styles.sectionRow, { marginTop: space.xxl, marginBottom: space.md }]}>
      <T variant="h3" accessibilityRole="header">
        {title}
      </T>
      {actionLabel && onAction ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${actionLabel}: ${title}`} onPress={onAction} hitSlop={space.md}>
          <T variant="small" color="accent">
            {actionLabel}
          </T>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Page holder: themed background with the status-bar inset. Bottom inset is left to the tab bar. */
export function Screen({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: colors.bg }, style]}>
      {children}
    </SafeAreaView>
  );
}

/** A thin progress bar. `value` is 0 to 1. */
export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const { colors, radius } = useTheme();
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label ?? 'Progress'}
      accessibilityValue={{ min: 0, max: 100, now: pct }}
      style={{ height: 5, borderRadius: radius.pill, backgroundColor: colors.sunken, overflow: 'hidden' }}
    >
      <View style={{ width: `${pct}%`, height: '100%', backgroundColor: colors.accent }} />
    </View>
  );
}

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  const { space } = useTheme();
  return (
    <View style={[styles.empty, { padding: space.xxxl }]} accessibilityRole="summary">
      <T variant="h3" style={styles.center}>
        {title}
      </T>
      {hint ? (
        <T variant="body" color="muted" style={[styles.center, { marginTop: space.sm }]}>
          {hint}
        </T>
      ) : null}
      {action ? <View style={{ marginTop: space.lg }}>{action}</View> : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { space } = useTheme();
  return (
    <View style={[styles.empty, { padding: space.xxxl }]} accessibilityRole="alert">
      <T variant="body" color="danger" style={styles.center}>
        {message}
      </T>
      {onRetry ? (
        <View style={{ marginTop: space.md }}>
          <Button label="Retry" variant="secondary" onPress={onRetry} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  button: { alignItems: 'center', justifyContent: 'center' },
  chip: { alignSelf: 'flex-start' },
  sectionRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  screen: { flex: 1 },
  empty: { alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
});

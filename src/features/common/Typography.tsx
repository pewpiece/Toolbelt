import { Text, type TextProps } from 'react-native';

import { useTheme, type TypeRole } from '@/features/settings/theme';
import type { Palette } from '@/features/settings/tokens';

type ColorKey = 'text' | 'muted' | 'accent' | 'danger' | 'onAccent';

export interface TProps extends TextProps {
  variant?: TypeRole;
  color?: ColorKey;
}

/** Themed text. One component for every text role, so type never gets written by hand in a screen. */
export function T({ variant = 'body', color = 'text', style, ...rest }: TProps) {
  const { type, colors } = useTheme();
  return <Text {...rest} style={[type[variant], { color: colors[color as keyof Palette] }, style]} />;
}

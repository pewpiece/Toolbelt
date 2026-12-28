import Feather from '@expo/vector-icons/Feather';
import type { ComponentProps } from 'react';

import { useTheme } from '@/features/settings/theme';
import type { Palette } from '@/features/settings/tokens';

export type IconName = ComponentProps<typeof Feather>['name'];

/** Feather icon in a theme colour. Decorative by default: give the pressable around it an accessibility label. */
export function Icon({
  name,
  size = 22,
  color = 'text',
}: {
  name: IconName;
  size?: number;
  color?: keyof Palette | string;
}) {
  const { colors } = useTheme();
  const resolved = (colors as unknown as Record<string, string>)[color] ?? color;
  return <Feather name={name} size={size} color={resolved} accessibilityElementsHidden importantForAccessibility="no" />;
}

import { useColorScheme, type TextStyle } from 'react-native';

import { useSettings, type ThemeMode } from '@/store/settings';

import { fonts, hit, palettes, radius, space, syntax, type Palette, type ThemeName } from './tokens';

export type TypeRole =
  | 'display'
  | 'h1'
  | 'h2'
  | 'h3'
  | 'reading'
  | 'body'
  | 'bodyStrong'
  | 'small'
  | 'caption'
  | 'eyebrow'
  | 'label'
  | 'code';

export interface Colors extends Palette {
  /** Syntax colours for code strips; `plain` follows the theme's code text. */
  token: Record<'plain' | 'comment' | 'string' | 'number' | 'keyword' | 'flag' | 'placeholder' | 'prompt', string>;
}

export interface Theme {
  name: ThemeName;
  dark: boolean;
  colors: Colors;
  space: typeof space;
  radius: typeof radius;
  fonts: typeof fonts;
  hit: number;
  /** Text styles per role. Sizes scale with the user's font-size setting (13 to 20, default 15). */
  type: Record<TypeRole, TextStyle>;
  /** Transitional size map for screens not yet moved to `type` roles. Removed when the last one is. */
  font: { body: number; small: number; title: number; code: number };
}

const BASE_SIZE = 15;

function typeRoles(fontSize: number): Record<TypeRole, TextStyle> {
  const k = fontSize / BASE_SIZE;
  const px = (n: number) => Math.round(n * k);
  const role = (family: string, size: number, line: number, extra: TextStyle = {}): TextStyle => ({
    fontFamily: family,
    fontSize: px(size),
    lineHeight: Math.round(px(size) * line),
    ...extra,
  });
  return {
    display: role(fonts.serifBold, 30, 1.15),
    h1: role(fonts.serifBold, 29, 1.2),
    h2: role(fonts.serifBold, 22, 1.25),
    h3: role(fonts.serifBold, 19, 1.3),
    reading: role(fonts.serif, 18, 1.65),
    body: role(fonts.sans, 15, 1.4),
    bodyStrong: role(fonts.sansBold, 15, 1.4),
    small: role(fonts.sans, 13, 1.4),
    caption: role(fonts.sans, 12, 1.35),
    eyebrow: role(fonts.sansBold, 11.5, 1.3, { letterSpacing: 1.4, textTransform: 'uppercase' }),
    label: role(fonts.sansBold, 14.5, 1.2),
    code: role(fonts.mono, 13, 1.55),
  };
}

/** `system` follows the OS (light = Paper, dark = Ink); the others are explicit. */
export function resolveThemeName(mode: ThemeMode, system: string | null | undefined): ThemeName {
  if (mode === 'system') return system === 'dark' ? 'ink' : 'paper';
  return mode;
}

export function buildTheme(mode: ThemeMode, system: string | null | undefined, fontSize: number): Theme {
  const name = resolveThemeName(mode, system);
  const p = palettes[name];
  return {
    name,
    dark: name === 'ink',
    colors: { ...p, token: { ...syntax, plain: p.codeText } },
    space,
    radius,
    fonts,
    hit,
    type: typeRoles(fontSize),
    font: {
      body: fontSize,
      small: Math.max(11, fontSize - 3),
      title: fontSize + 5,
      code: Math.max(11, fontSize - 1),
    },
  };
}

export function useTheme(): Theme {
  const system = useColorScheme();
  const mode = useSettings((s) => s.themeMode);
  const fontSize = useSettings((s) => s.fontSize);
  return buildTheme(mode, system, fontSize);
}

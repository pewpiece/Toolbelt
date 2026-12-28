/**
 * Design tokens for the "Paper & Ink" language (see DESIGN.md, sections 1 to 3).
 * DESIGN.md is the written source; `theme.test.ts` checks these values against its table and
 * recomputes the WCAG contrast of every pair, so the two cannot drift apart.
 */

export type ThemeName = 'paper' | 'ink' | 'sepia';

export interface Palette {
  bg: string;
  surface: string;
  sunken: string;
  text: string;
  muted: string;
  rule: string;
  accent: string;
  onAccent: string;
  accentSoft: string;
  highlightBg: string;
  highlightText: string;
  danger: string;
  codeBg: string;
  codeText: string;
}

export const palettes: Record<ThemeName, Palette> = {
  paper: {
    bg: '#F5F0E6',
    surface: '#FCFAF5',
    sunken: '#EDE6D8',
    text: '#1E2430',
    muted: '#5A6170',
    rule: '#D8CFBD',
    accent: '#1F6F6B',
    onAccent: '#FFFFFF',
    accentSoft: '#D9EBE7',
    highlightBg: '#F3E2B3',
    highlightText: '#5C3D05',
    danger: '#A23B2C',
    codeBg: '#1B2230',
    codeText: '#E9E4D8',
  },
  ink: {
    bg: '#11151C',
    surface: '#181D26',
    sunken: '#0D1117',
    text: '#E8E4DA',
    muted: '#9AA1AD',
    rule: '#2A313D',
    accent: '#6FC3BB',
    onAccent: '#0B1514',
    accentSoft: '#1C3A3A',
    highlightBg: '#3A3016',
    highlightText: '#EBCB80',
    danger: '#E58B7B',
    codeBg: '#0D1117',
    codeText: '#E8E4DA',
  },
  sepia: {
    bg: '#EADFC8',
    surface: '#F1E8D4',
    sunken: '#E0D3B8',
    text: '#3B2F20',
    muted: '#645340',
    rule: '#CFC0A0',
    accent: '#714718',
    onAccent: '#FFFFFF',
    accentSoft: '#DCC9A2',
    highlightBg: '#E8CF8E',
    highlightText: '#4A3208',
    danger: '#9A3322',
    codeBg: '#2B2418',
    codeText: '#EFE6D2',
  },
};

/** Syntax colours used inside the (always dark) code strips. `plain` is the theme's codeText. */
export const syntax = {
  prompt: '#7FD1C7',
  flag: '#9CC8F2',
  comment: '#8A93A3',
  string: '#9ADFA9',
  number: '#F0B27A',
  keyword: '#C9A9F5',
  placeholder: '#EBCB80',
} as const;

/** Left-rule colours of an entry "slip" by type (command uses the theme accent). */
export const entryRule = { snippet: '#B8741A', checklist: '#7A5C9E' } as const;

/** Spacing scale, in px. Nothing off this scale is allowed in screens. */
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32, huge: 48 } as const;

export const radius = { xs: 4, md: 10, lg: 14, pill: 99 } as const;

/** Minimum touch target (px). */
export const hit = 44;

/** Motion durations in ms (DESIGN.md section 3). */
export const motion = { fast: 180, normal: 240 } as const;

/** Canvases of the Quotes page, per category. Text on all of them is `quoteInk`. */
export const quoteCanvas = {
  all: { from: '#243447', to: '#1B2634' },
  focus: { from: '#243447', to: '#1B2634' },
  craft: { from: '#2C4538', to: '#213428' },
  resilience: { from: '#51352C', to: '#3C2721' },
  learning: { from: '#3A2D4A', to: '#2B2137' },
  tech: { from: '#2B313C', to: '#1F242D' },
  reflection: { from: '#3B3326', to: '#2B251B' },
} as const;
export type QuoteCategory = keyof typeof quoteCanvas;

export const quoteInk = {
  /** Thin outlines on the Quotes page (round buttons). */
  outline: 'rgba(242,235,221,0.35)', text: '#F2EBDD', gold: '#E3B964', muted: '#BDB39C' } as const;

/** Ink for the typographic book covers; every cover colour must keep 4.5:1 against it (content test). */
export const bookInk = '#F5EFE0';

/** Font family names registered by `fonts.ts` (IBM Plex, bundled so it works offline). */
export const fonts = {
  serif: 'IBMPlexSerif_400Regular',
  serifItalic: 'IBMPlexSerif_400Regular_Italic',
  serifBold: 'IBMPlexSerif_600SemiBold',
  sans: 'IBMPlexSans_400Regular',
  sansBold: 'IBMPlexSans_600SemiBold',
  mono: 'IBMPlexMono_400Regular',
} as const;

/** Dimmed backdrop behind bottom sheets (same in every theme). */
export const scrim = 'rgba(0,0,0,0.45)';

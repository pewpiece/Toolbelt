import fs from 'fs';
import path from 'path';

import { buildTheme, resolveThemeName } from '../theme';
import { contrast } from '@/test/contrast';

import { palettes, quoteCanvas, quoteInk, space, syntax, type Palette } from '../tokens';

describe('theme resolution', () => {
  it('maps system to Paper/Ink and respects explicit choices', () => {
    expect(resolveThemeName('system', 'dark')).toBe('ink');
    expect(resolveThemeName('system', 'light')).toBe('paper');
    expect(resolveThemeName('system', null)).toBe('paper');
    expect(resolveThemeName('sepia', 'dark')).toBe('sepia');
    expect(buildTheme('ink', 'light', 15).dark).toBe(true);
    expect(buildTheme('sepia', 'dark', 15).dark).toBe(false);
  });

  it('scales type roles from the font-size setting and keeps line heights proportional', () => {
    const base = buildTheme('paper', null, 15).type;
    const big = buildTheme('paper', null, 20).type;
    expect(base.reading.fontSize).toBe(18);
    expect(big.reading.fontSize).toBe(24);
    expect(base.reading.lineHeight).toBeCloseTo(18 * 1.65, 0);
    expect(base.eyebrow.textTransform).toBe('uppercase');
    expect(base.code.fontFamily).toBe('IBMPlexMono_400Regular');
  });

  it('exposes only on-scale spacing', () => {
    expect(Object.values(space)).toEqual([4, 8, 12, 16, 20, 24, 32, 48]);
  });
});

describe('contrast (WCAG AA)', () => {
  const textPairs: [keyof Palette, keyof Palette][] = [
    ['text', 'bg'],
    ['text', 'surface'],
    ['muted', 'bg'],
    ['muted', 'surface'],
    ['muted', 'sunken'],
    ['accent', 'bg'],
    ['accent', 'surface'],
    ['onAccent', 'accent'],
    ['danger', 'bg'],
    ['danger', 'surface'],
    ['highlightText', 'highlightBg'],
    ['codeText', 'codeBg'],
    ['text', 'accentSoft'],
    ['accent', 'accentSoft'],
  ];
  for (const [name, p] of Object.entries(palettes)) {
    it.each(textPairs)(`${name}: %s on %s is at least 4.5:1`, (fg, bg) => {
      expect(contrast(p[fg], p[bg])).toBeGreaterThanOrEqual(4.5);
    });
    it(`${name}: syntax colours are readable on the code strip`, () => {
      for (const c of Object.values(syntax)) expect(contrast(c, p.codeBg)).toBeGreaterThanOrEqual(4.5);
    });
  }

  it('quote text, gold and muted text pass on every canvas (both gradient ends)', () => {
    for (const canvas of Object.values(quoteCanvas)) {
      for (const end of [canvas.from, canvas.to]) {
        expect(contrast(quoteInk.text, end)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(quoteInk.gold, end)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(quoteInk.muted, end)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe('DESIGN.md stays in sync with the tokens', () => {
  const md = fs.readFileSync(path.join(__dirname, '../../../../DESIGN.md'), 'utf8');
  const rows: Record<string, string[]> = {};
  for (const line of md.split('\n')) {
    const m = line.match(/^\| `(\w+)` \| `(#[0-9A-Fa-f]{6})` \| `(#[0-9A-Fa-f]{6})` \| `(#[0-9A-Fa-f]{6})` \|/);
    if (m) rows[m[1]] = [m[2], m[3], m[4]];
  }

  it.each(['bg', 'surface', 'sunken', 'text', 'muted', 'rule', 'accent', 'onAccent', 'accentSoft', 'danger'] as const)(
    'token %s matches the table',
    (key) => {
      expect(rows[key]).toBeDefined();
      const [paper, ink, sepia] = rows[key].map((h) => h.toUpperCase());
      expect(palettes.paper[key].toUpperCase()).toBe(paper);
      expect(palettes.ink[key].toUpperCase()).toBe(ink);
      expect(palettes.sepia[key].toUpperCase()).toBe(sepia);
    },
  );
});

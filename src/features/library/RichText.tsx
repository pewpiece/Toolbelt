import { Text, View } from 'react-native';

import type { Block, Inline } from '@/services/content/markdown';
import { parseBody } from '@/services/content/markdown';
import { T } from '@/features/common/Typography';
import { CodeStrip } from '@/features/items/CodeStrip';
import { useTheme } from '@/features/settings/theme';

/** Renders the note dialect (see services/content/markdown.ts). Glossary terms are tappable. */
export function RichText({ body, onTerm }: { body: string; onTerm?: (key: string, shown: string) => void }) {
  const { colors, space, radius, type, fonts } = useTheme();

  const inline = (parts: Inline[], keyPrefix: string) =>
    parts.map((p, i) => {
      const key = `${keyPrefix}-${i}`;
      if (p.t === 'text') return p.s;
      if (p.t === 'bold') return <Text key={key} style={{ fontFamily: fonts.serifBold }}>{p.s}</Text>;
      if (p.t === 'italic') return <Text key={key} style={{ fontFamily: fonts.serifItalic }}>{p.s}</Text>;
      if (p.t === 'code') return <Text key={key} style={{ fontFamily: fonts.mono, fontSize: type.code.fontSize, backgroundColor: colors.sunken }}>{` ${p.s} `}</Text>;
      return (
        <Text
          key={key}
          accessibilityRole="button"
          accessibilityLabel={`${p.s}: tap for the meaning`}
          onPress={() => onTerm?.(p.key, p.s)}
          style={{ textDecorationLine: 'underline', textDecorationStyle: 'dotted', textDecorationColor: colors.accent }}
        >
          {p.s}
        </Text>
      );
    });

  const render = (b: Block, i: number) => {
    switch (b.t) {
      case 'h2':
        return (
          <T key={i} variant="h2" accessibilityRole="header" style={{ marginTop: space.xxl, marginBottom: space.sm }}>
            {inline(b.inline, `h${i}`)}
          </T>
        );
      case 'h3':
        return (
          <T key={i} variant="h3" accessibilityRole="header" style={{ marginTop: space.xl, marginBottom: space.xs }}>
            {inline(b.inline, `h${i}`)}
          </T>
        );
      case 'p':
        return (
          <T key={i} variant="reading" style={{ marginBottom: space.md }}>
            {inline(b.inline, `p${i}`)}
          </T>
        );
      case 'ul':
      case 'ol':
        return (
          <View key={i} style={{ marginBottom: space.md }}>
            {b.items.map((item, j) => (
              <View key={j} style={{ flexDirection: 'row', marginBottom: space.xs }}>
                <T variant="reading" color="muted" style={{ width: space.xxl }}>
                  {b.t === 'ul' ? '\u2022' : `${j + 1}.`}
                </T>
                <T variant="reading" style={{ flex: 1 }}>
                  {inline(item, `l${i}-${j}`)}
                </T>
              </View>
            ))}
          </View>
        );
      case 'code':
        return (
          <View key={i} style={{ marginVertical: space.md }}>
            <CodeStrip code={b.text} language={b.lang || null} />
          </View>
        );
      case 'callout':
        return (
          <View key={i} style={{ backgroundColor: colors.highlightBg, borderRadius: radius.md, padding: space.md + 1, marginVertical: space.md }}>
            <T variant="eyebrow" style={{ color: colors.highlightText, marginBottom: space.xs }}>
              {b.label}
            </T>
            <T variant="body" style={{ color: colors.highlightText }}>
              {inline(b.inline, `c${i}`)}
            </T>
          </View>
        );
    }
  };

  return <View>{parseBody(body).map(render)}</View>;
}

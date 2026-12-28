import { Pressable, View } from 'react-native';

import type { Quote } from '@/data/libraryTypes';
import { T } from '@/features/common/Typography';
import { useTheme } from '@/features/settings/theme';
import { quoteCanvas, quoteInk } from '@/features/settings/tokens';

/** A quote on its own canvas colour, as a card. Opens the Quotes page at this quote. */
export function QuoteTeaser({ quote, onOpen, cta, testID = 'quote-teaser' }: { quote: Quote; onOpen: (q: Quote) => void; cta?: string; testID?: string }) {
  const { space, radius, fonts } = useTheme();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`Quote by ${quote.author}. Open quotes`}
      onPress={() => onOpen(quote)}
      style={{ backgroundColor: quoteCanvas[quote.category].from, borderRadius: radius.lg, padding: space.xl }}
    >
      <T variant="reading" style={{ color: quoteInk.text, fontFamily: fonts.serifItalic, fontSize: 17, lineHeight: 25 }} numberOfLines={5}>
        {`\u201C${quote.text}\u201D`}
      </T>
      <T variant="eyebrow" style={{ color: quoteInk.gold, marginTop: space.md }}>
        {quote.author}
        {quote.source ? ` \u00B7 ${quote.source.split(',').pop()?.trim()}` : ''}
      </T>
      {cta ? (
        <View style={{ marginTop: space.md, alignSelf: 'flex-start', borderColor: quoteInk.muted, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.xs + 2 }}>
          <T variant="small" style={{ color: quoteInk.text }}>
            {cta}
          </T>
        </View>
      ) : null}
    </Pressable>
  );
}

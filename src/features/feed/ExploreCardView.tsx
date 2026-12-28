import { Pressable, View } from 'react-native';

import { useNav } from '@/features/common/useNav';
import { T } from '@/features/common/Typography';
import { Card } from '@/features/common/ui';
import { BookCover } from '@/features/books/BookCover';
import { ItemCard } from '@/features/items/ItemCard';
import { NoteCard } from '@/features/library/NoteCard';
import { QuoteTeaser } from '@/features/quotes/QuoteTeaser';
import { ShortcutRow } from '@/features/shortcuts/ShortcutRow';
import { useTheme } from '@/features/settings/theme';
import type { ExploreCard } from '@/services/feed';
import { useCopy } from '@/store/copy';
import { useSettings } from '@/store/settings';

/** Any entry as a card, for the Feed's mixed streams. */
export function ExploreCardView({ card }: { card: ExploreCard }) {
  const nav = useNav();
  const { space } = useTheme();
  const requestCopy = useCopy((s) => s.requestCopy);
  const os = useSettings((s) => s.shortcutOs);
  const wrap = { marginBottom: space.md } as const;

  switch (card.kind) {
    case 'item':
      return <ItemCard item={card.item} onOpen={nav.item} onCopy={requestCopy} />;
    case 'note':
      return <NoteCard note={card.note} onPress={nav.note} />;
    case 'shortcut':
      return (
        <Card style={wrap}>
          <T variant="eyebrow" color="accent" style={{ marginBottom: space.xs }}>
            Shortcut
          </T>
          <ShortcutRow shortcut={card.shortcut} os={os} showApp />
        </Card>
      );
    case 'book':
      return (
        <Pressable testID={`explore-book-${card.book.slug}`} accessibilityRole="button" accessibilityLabel={`Book: ${card.book.title}`} onPress={() => nav.book(card.book)} style={wrap}>
          <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
            <BookCover book={card.book} onPress={nav.book} />
            <View style={{ flex: 1 }}>
              <T variant="eyebrow" color="accent">
                Book
              </T>
              <T variant="h3" style={{ marginTop: space.xs }}>
                {card.book.title}
              </T>
              <T variant="caption" color="muted">
                {card.book.author}
              </T>
              <T variant="small" color="muted" numberOfLines={3} style={{ marginTop: space.sm }}>
                {card.book.oneLine}
              </T>
            </View>
          </Card>
        </Pressable>
      );
    case 'quote':
      return (
        <View style={wrap}>
          <QuoteTeaser quote={card.quote} onOpen={nav.quotes} />
        </View>
      );
  }
}

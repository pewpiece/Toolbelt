import { Pressable, View } from 'react-native';

import type { Book } from '@/data/libraryTypes';
import { T } from '@/features/common/Typography';
import { useTheme } from '@/features/settings/theme';
import { bookInk as COVER_INK } from '@/features/settings/tokens';

/** A typographic cover (colour + title), so books need no image files. */
export function BookCover({ book, onPress, size = 'md' }: { book: Book; onPress?: (b: Book) => void; size?: 'md' | 'lg' }) {
  const { space, fonts } = useTheme();
  const w = size === 'lg' ? 132 : 92;
  const h = size === 'lg' ? 188 : 132;
  return (
    <Pressable
      testID={`book-${book.slug}`}
      accessibilityRole="button"
      accessibilityLabel={`${book.title} by ${book.author}`}
      onPress={() => onPress?.(book)}
      style={{ width: w, height: h, backgroundColor: book.cover, borderTopLeftRadius: 4, borderBottomLeftRadius: 4, borderTopRightRadius: 8, borderBottomRightRadius: 8, padding: space.sm + 2, paddingLeft: space.md + 4, justifyContent: 'space-between', marginRight: space.md }}
    >
      <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 6, backgroundColor: 'rgba(0,0,0,0.2)', borderTopLeftRadius: 4, borderBottomLeftRadius: 4 }} />
      <T variant="eyebrow" style={{ color: COVER_INK, fontSize: 9, opacity: 0.9 }} numberOfLines={1}>
        {book.category}
      </T>
      <T variant="h3" style={{ color: COVER_INK, fontFamily: fonts.serifBold, fontSize: size === 'lg' ? 19 : 13, lineHeight: size === 'lg' ? 24 : 17 }} numberOfLines={4}>
        {book.title}
      </T>
    </Pressable>
  );
}

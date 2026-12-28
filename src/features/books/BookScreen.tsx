import { useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { ScreenHeader } from '@/features/common/ScreenHeader';
import { T } from '@/features/common/Typography';
import { EmptyState, ErrorState, Screen } from '@/features/common/ui';
import { useQuery } from '@/features/common/useQuery';
import { BookmarkButton } from '@/features/saved/BookmarkButton';
import { MyNotes } from '@/features/saved/MyNotes';
import { useTheme } from '@/features/settings/theme';
import { getRepos } from '@/store/repos';

import { BookCover } from './BookCover';

/** One book: the verdict, who it is for, the key ideas, and one thing to try this week. */
export default function BookScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { colors, space, radius } = useTheme();
  const { data: book, error, reload } = useQuery(() => getRepos().reference.bookBySlug(slug), slug);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (book === undefined) return null;
  if (book === null) {
    return (
      <Screen>
        <ScreenHeader backLabel="Books" />
        <EmptyState title="Book not found" />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader eyebrow={book.category} backLabel="Books" right={<BookmarkButton type="book" id={book.id} />} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge * 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
          <BookCover book={book} size="lg" />
          <View style={{ flex: 1 }}>
            <T variant="h1" accessibilityRole="header">
              {book.title}
            </T>
            <T variant="small" color="muted" style={{ marginTop: space.xs }}>
              {book.author}
            </T>
          </View>
        </View>

        <View style={{ borderLeftWidth: 3, borderLeftColor: colors.accent, backgroundColor: colors.accentSoft, borderTopRightRadius: radius.md, borderBottomRightRadius: radius.md, padding: space.md + 2, marginTop: space.xl }}>
          <T variant="eyebrow" color="accent" style={{ marginBottom: space.xs }}>
            In one line
          </T>
          <T variant="reading">{book.oneLine}</T>
        </View>

        {book.audience ? (
          <>
            <T variant="h3" accessibilityRole="header" style={{ marginTop: space.xxl, marginBottom: space.xs }}>
              Who it is for
            </T>
            <T variant="reading">{book.audience}</T>
          </>
        ) : null}

        <T variant="h3" accessibilityRole="header" style={{ marginTop: space.xxl, marginBottom: space.sm }}>
          Key ideas
        </T>
        {book.keyIdeas.map((idea, i) => (
          <View key={i} style={{ flexDirection: 'row', marginBottom: space.sm }}>
            <T variant="reading" color="accent" style={{ width: space.xxl + 4 }}>
              {i + 1}.
            </T>
            <T variant="reading" style={{ flex: 1 }}>
              {idea}
            </T>
          </View>
        ))}

        <View style={{ backgroundColor: colors.highlightBg, borderRadius: radius.md, padding: space.md + 1, marginTop: space.lg }}>
          <T variant="eyebrow" style={{ color: colors.highlightText, marginBottom: space.xs }}>
            Try this week
          </T>
          <T variant="body" style={{ color: colors.highlightText }}>
            {book.apply}
          </T>
        </View>

        <T variant="caption" color="muted" style={{ marginTop: space.lg }}>
          Written for this app in its own words, not the book&apos;s text. Read the book for the full argument.
        </T>

        <MyNotes type="book" id={book.id} />
      </ScrollView>
    </Screen>
  );
}

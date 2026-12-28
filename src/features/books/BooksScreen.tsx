import { Pressable, ScrollView, View } from 'react-native';

import { ScreenHeader } from '@/features/common/ScreenHeader';
import { T } from '@/features/common/Typography';
import { EmptyState, ErrorState, Screen, SectionHeader } from '@/features/common/ui';
import { useNav } from '@/features/common/useNav';
import { useQuery } from '@/features/common/useQuery';
import { useTheme } from '@/features/settings/theme';
import { getRepos } from '@/store/repos';

import { BookCover } from './BookCover';

/** The bookshelf: short summaries, grouped by theme. */
export default function BooksScreen() {
  const nav = useNav();
  const { space } = useTheme();
  const { data: books, error, reload } = useQuery(() => getRepos().reference.books());

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!books) return null;
  const categories = [...new Set(books.map((b) => b.category))];

  return (
    <Screen>
      <ScreenHeader eyebrow="Short summaries in plain words" title="Books" backLabel="Library" />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge * 2 }}>
        {books.length === 0 ? <EmptyState title="The shelf is empty" hint="Books arrive with the content update." /> : null}
        {categories.map((c) => (
          <View key={c}>
            <SectionHeader title={c} />
            {books
              .filter((b) => b.category === c)
              .map((b) => (
                <Pressable
                  key={b.id}
                  testID={`row-${b.slug}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${b.title} by ${b.author}`}
                  onPress={() => nav.book(b)}
                  style={{ flexDirection: 'row', alignItems: 'center', marginBottom: space.lg }}
                >
                  <BookCover book={b} onPress={nav.book} />
                  <View style={{ flex: 1 }}>
                    <T variant="h3">{b.title}</T>
                    <T variant="caption" color="muted">
                      {b.author}
                    </T>
                    <T variant="small" color="muted" numberOfLines={3} style={{ marginTop: space.sm }}>
                      {b.oneLine}
                    </T>
                  </View>
                </Pressable>
              ))}
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}

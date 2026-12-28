import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import { Icon } from '@/features/common/Icon';
import { T } from '@/features/common/Typography';
import { Card, ErrorState, Screen, SectionHeader } from '@/features/common/ui';
import { useNav } from '@/features/common/useNav';
import { useQuery } from '@/features/common/useQuery';
import { useTheme } from '@/features/settings/theme';
import { getRepos } from '@/store/repos';

import { SearchResults } from './SearchResults';

/** Everything in one place: browse by topic and pack, or search all of it. */
export default function LibraryScreen() {
  const params = useLocalSearchParams<{ q?: string; focus?: string }>();
  const nav = useNav();
  const { colors, space, radius, type } = useTheme();
  const [text, setText] = useState(params.q ?? '');
  const input = useRef<TextInput>(null);
  const q = text.trim();

  // Arriving with a search already chosen (a tag chip, a glossary link): adopt it once per change.
  const [seenQ, setSeenQ] = useState<string | undefined>(params.q);
  if (params.q !== seenQ) {
    setSeenQ(params.q);
    if (params.q !== undefined) setText(params.q);
  }
  useEffect(() => {
    if (params.focus === '1') input.current?.focus();
  }, [params.focus]);

  const { data, error, reload } = useQuery(() => {
    const repos = getRepos();
    return q
      ? { results: repos.search.all(q, 30) }
      : { topics: repos.library.topics(), packs: repos.packs.list(), terms: repos.library.terms().length };
  }, q);

  if (error) return <ErrorState message={error} onRetry={reload} />;

  return (
    <Screen>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge * 2 }}>
        <T variant="display" accessibilityRole="header" style={{ marginTop: space.md }}>
          Library
        </T>
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.rule, borderWidth: 1, borderRadius: radius.lg - 2, paddingHorizontal: space.lg, minHeight: 48, marginTop: space.lg }}>
          <Icon name="search" size={18} color="muted" />
          <TextInput
            ref={input}
            testID="library-search"
            accessibilityLabel="Search the library"
            value={text}
            onChangeText={setText}
            placeholder="Search notes, commands, shortcuts, books"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            style={[type.body, { flex: 1, color: colors.text, marginLeft: space.md, paddingVertical: space.sm }]}
          />
          {text ? (
            <Pressable testID="library-clear" accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={space.md} onPress={() => setText('')}>
              <Icon name="x" size={18} color="muted" />
            </Pressable>
          ) : null}
        </View>

        {data && 'results' in data && data.results ? (
          <SearchResults results={data.results} query={q} />
        ) : data && 'topics' in data ? (
          <>
            <SectionHeader title="Topics" />
            {data.topics.map((t) => (
              <Pressable key={t.slug} testID={`lib-topic-${t.slug}`} accessibilityRole="button" accessibilityLabel={`${t.title}, ${t.count}`} onPress={() => nav.topic(t)} style={{ marginBottom: space.sm }}>
                <Card style={{ flexDirection: 'row', alignItems: 'center', padding: space.md + 2 }}>
                  <T variant="code" color="accent" style={{ width: 64 }} numberOfLines={1}>
                    {t.glyph}
                  </T>
                  <View style={{ flex: 1 }}>
                    <T variant="bodyStrong">{t.title}</T>
                    <T variant="caption" color="muted" numberOfLines={1}>
                      {t.tagline}
                    </T>
                  </View>
                  <T variant="caption" color="muted">
                    {t.count}
                  </T>
                </Card>
              </Pressable>
            ))}

            <SectionHeader title="Command packs" />
            {data.packs.map((p) => (
              <Pressable key={p.id} testID={`lib-pack-${p.id}`} accessibilityRole="button" accessibilityLabel={`${p.name}, ${p.itemCount} commands`} onPress={() => nav.pack(p.id)} style={{ marginBottom: space.sm }}>
                <Card style={{ flexDirection: 'row', alignItems: 'center', padding: space.md + 2 }}>
                  <View style={{ flex: 1 }}>
                    <T variant="bodyStrong">{p.name}</T>
                    <T variant="caption" color="muted">
                      {p.category}
                    </T>
                  </View>
                  <T variant="caption" color="muted">
                    {p.itemCount}
                  </T>
                </Card>
              </Pressable>
            ))}

            <SectionHeader title="More" />
            <Pressable testID="lib-glossary" accessibilityRole="button" accessibilityLabel={`Glossary, ${data.terms} terms`} onPress={() => nav.glossary()}>
              <Card style={{ flexDirection: 'row', alignItems: 'center', padding: space.md + 2 }}>
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong">Glossary</T>
                  <T variant="caption" color="muted">
                    Plain-English meanings of the jargon
                  </T>
                </View>
                <T variant="caption" color="muted">
                  {data.terms}
                </T>
              </Card>
            </Pressable>
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

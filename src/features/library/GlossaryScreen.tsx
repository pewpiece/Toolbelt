import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { SectionList, TextInput, View } from 'react-native';

import { ScreenHeader } from '@/features/common/ScreenHeader';
import { T } from '@/features/common/Typography';
import { EmptyState, ErrorState, Screen } from '@/features/common/ui';
import { useQuery } from '@/features/common/useQuery';
import { useTheme } from '@/features/settings/theme';
import { getRepos } from '@/store/repos';

/** Every glossary term, A to Z, with a filter. */
export default function GlossaryScreen() {
  const params = useLocalSearchParams<{ q?: string }>();
  const { colors, space, radius, type } = useTheme();
  const [filter, setFilter] = useState(params.q ?? '');
  const { data: terms, error, reload } = useQuery(() => getRepos().library.terms());

  if (error) return <ErrorState message={error} onRetry={reload} />;
  const needle = filter.trim().toLowerCase();
  const shown = (terms ?? []).filter((t) => !needle || t.term.toLowerCase().includes(needle) || t.definition.toLowerCase().includes(needle));
  const letters = [...new Set(shown.map((t) => t.term[0].toUpperCase()))].sort();
  const sections = letters.map((l) => ({ title: l, data: shown.filter((t) => t.term[0].toUpperCase() === l) }));

  return (
    <Screen>
      <SectionList
        sections={sections}
        keyExtractor={(t) => String(t.id)}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.huge * 2 }}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View>
            <ScreenHeader eyebrow="Plain English" title="Glossary" backLabel="Library" />
            <TextInput
              testID="glossary-filter"
              accessibilityLabel="Filter the glossary"
              value={filter}
              onChangeText={setFilter}
              placeholder="Filter terms"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              style={[type.body, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.rule, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: space.lg, minHeight: 44, marginBottom: space.md }]}
            />
          </View>
        }
        renderSectionHeader={({ section }) => (
          <T variant="h3" color="accent" accessibilityRole="header" style={{ marginTop: space.lg, marginBottom: space.xs }}>
            {section.title}
          </T>
        )}
        renderItem={({ item }) => (
          <View style={{ paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: colors.rule }}>
            <T variant="bodyStrong">{item.term}</T>
            <T variant="small" color="muted" style={{ marginTop: space.xs }}>
              {item.definition}
            </T>
          </View>
        )}
        ListEmptyComponent={<EmptyState title="No terms found" hint={needle ? 'Try fewer letters.' : 'The glossary fills up with the content.'} />}
      />
    </Screen>
  );
}

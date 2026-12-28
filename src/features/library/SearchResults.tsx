import { Pressable, View } from 'react-native';

import type { SearchHit, SearchKind } from '@/data/libraryTypes';
import { T } from '@/features/common/Typography';
import { Card, EmptyState, SectionHeader } from '@/features/common/ui';
import { useNav } from '@/features/common/useNav';
import { ItemCard } from '@/features/items/ItemCard';
import { useTheme } from '@/features/settings/theme';
import { useCopy } from '@/store/copy';
import { getRepos } from '@/store/repos';

import type { SearchResults as Results } from '@/data/searchRepo';

const GROUPS: { kind: SearchKind; title: string }[] = [
  { kind: 'note', title: 'Notes' },
  { kind: 'term', title: 'Glossary' },
  { kind: 'shortcut', title: 'Shortcuts' },
  { kind: 'book', title: 'Books' },
  { kind: 'quote', title: 'Quotes' },
  { kind: 'user_note', title: 'Your notes' },
];

/** Opens what a search hit points at. */
function useOpenHit() {
  const nav = useNav();
  return (hit: SearchHit) => {
    const { library, reference, saved } = getRepos();
    if (hit.kind === 'note') {
      const n = library.noteById(hit.id);
      if (n) nav.note(n);
    } else if (hit.kind === 'book') {
      const b = reference.bookById(hit.id);
      if (b) nav.book(b);
    } else if (hit.kind === 'quote') {
      nav.quotes({ id: hit.id });
    } else if (hit.kind === 'shortcut') {
      const s = reference.shortcutById(hit.id);
      if (s) nav.shortcuts(s.app);
    } else if (hit.kind === 'term') {
      nav.glossary(library.termById(hit.id)?.term);
    } else {
      const a = saved.annotation(hit.id);
      if (!a) return;
      if (a.targetType === 'note') {
        const n = library.noteById(a.targetId);
        if (n) nav.note(n);
      } else if (a.targetType === 'book') {
        const b = reference.bookById(a.targetId);
        if (b) nav.book(b);
      } else if (a.targetType === 'quote') nav.quotes({ id: a.targetId });
      else nav.item({ id: a.targetId });
    }
  };
}

export function SearchResults({ results, query }: { results: Results; query: string }) {
  const nav = useNav();
  const { space } = useTheme();
  const requestCopy = useCopy((s) => s.requestCopy);
  const open = useOpenHit();
  const total = results.items.length + results.library.length;

  if (total === 0) {
    return <EmptyState title="No matches" hint={`Nothing found for \u201C${query}\u201D. Try a shorter word, or the first letters of one.`} />;
  }
  return (
    <View testID="search-results">
      {GROUPS.map(({ kind, title }) => {
        const hits = results.library.filter((h) => h.kind === kind);
        if (hits.length === 0) return null;
        return (
          <View key={kind}>
            <SectionHeader title={title} />
            {hits.map((h) => (
              <Pressable
                key={`${h.kind}-${h.id}`}
                testID={`hit-${h.kind}-${h.id}`}
                accessibilityRole="button"
                accessibilityLabel={`${title}: ${h.title}`}
                onPress={() => open(h)}
                style={{ marginBottom: space.sm }}
              >
                <Card style={{ padding: space.md + 2 }}>
                  <T variant="bodyStrong" numberOfLines={1}>
                    {h.title}
                  </T>
                  <T variant="small" color="muted" numberOfLines={2} style={{ marginTop: space.xs }}>
                    {h.snippet}
                  </T>
                </Card>
              </Pressable>
            ))}
          </View>
        );
      })}
      {results.items.length > 0 ? (
        <View>
          <SectionHeader title="Commands" />
          {results.items.map((i) => (
            <ItemCard key={i.id} item={i} onOpen={nav.item} onCopy={requestCopy} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

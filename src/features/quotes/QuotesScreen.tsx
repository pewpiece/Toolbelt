import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Quote, QuoteCategoryName } from '@/data/libraryTypes';
import { Icon } from '@/features/common/Icon';
import { T } from '@/features/common/Typography';
import { ErrorState } from '@/features/common/ui';
import { useQuery } from '@/features/common/useQuery';
import { useTheme } from '@/features/settings/theme';
import { quoteCanvas, quoteInk } from '@/features/settings/tokens';
import { useLibrary } from '@/store/library';
import { getRepos } from '@/store/repos';
import { useToast } from '@/store/toast';

type Tab = 'all' | 'saved' | QuoteCategoryName;
const LABEL: Record<string, string> = { all: 'All', saved: 'Saved', focus: 'Focus', craft: 'Craft', learning: 'Learning', resilience: 'Resilience', tech: 'Tech', reflection: 'Reflection' };

/** The Quotes page: its own full-screen world. One quote per page, swiped vertically. */
export default function QuotesScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { space, radius, fonts, hit } = useTheme();
  const bump = useLibrary((s) => s.bump);
  const [tab, setTab] = useState<Tab>('all');
  const [index, setIndex] = useState(0);
  const [pageH, setPageH] = useState(0);
  const [hinted, setHinted] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const list = useRef<FlatList<Quote>>(null);
  // The quote to open on (from the Feed); cleared as soon as the reader picks another tab.
  const [startId, setStartId] = useState<number | null>(params.id ? Number(params.id) : null);

  const { data, error, reload } = useQuery(() => {
    const repos = getRepos();
    const favourites = new Set(repos.saved.saved('quote').map((s) => s.id));
    const all = repos.reference.quotes();
    const quotes = tab === 'all' ? all : tab === 'saved' ? all.filter((q) => favourites.has(q.id)) : all.filter((q) => q.category === tab);
    return { quotes, favourites, tabs: ['all', 'saved', ...repos.reference.quoteCategories().map((c) => c.category)] as Tab[] };
  }, tab);

  const quotes = useMemo(() => data?.quotes ?? [], [data]);
  const initial = startId !== null ? Math.max(0, quotes.findIndex((q) => q.id === startId)) : 0;
  // Until the reader scrolls, the page shown is the one we opened on.
  const pos = Math.min(scrolled ? index : initial, Math.max(0, quotes.length - 1));
  const current = quotes[pos];
  const bg = quoteCanvas[current?.category ?? 'all'].from;

  const onLayout = useCallback(
    (e: LayoutChangeEvent) => {
      const h = Math.round(e.nativeEvent.layout.height);
      if (h !== pageH) setPageH(h);
    },
    [pageH],
  );

  function onScrollEnd(e: NativeSyntheticEvent<NativeScrollEvent>) {
    if (!pageH) return;
    setIndex(Math.round(e.nativeEvent.contentOffset.y / pageH));
    setScrolled(true);
    setHinted(false);
  }

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;

  async function copy(q: Quote) {
    try {
      await Clipboard.setStringAsync(`\u201C${q.text}\u201D \u2014 ${q.author}`);
      useToast.getState().show('Copied');
    } catch {
      useToast.getState().show('Could not access the clipboard.', 'error');
    }
  }

  function favourite(q: Quote) {
    const now = getRepos().saved.toggleBookmark('quote', q.id);
    useToast.getState().show(now ? 'Saved to favourites' : 'Removed from favourites');
    bump();
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={{ flex: 1, backgroundColor: bg }}>
      <StatusBar style="light" />
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xl, minHeight: hit }}>
        <Pressable testID="back" accessibilityRole="button" accessibilityLabel="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={space.md} style={{ flexDirection: 'row', alignItems: 'center', minHeight: hit }}>
          <Icon name="chevron-left" size={22} color={quoteInk.text} />
          <T variant="small" style={{ color: quoteInk.text }}>
            Back
          </T>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: space.xl }}>
        {data.tabs.map((t) => (
          <Pressable
            key={t}
            testID={`qtab-${t}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === t }}
            accessibilityLabel={LABEL[t]}
            onPress={() => {
              setTab(t);
              setIndex(0);
              setScrolled(true);
              setStartId(null);
              list.current?.scrollToOffset({ offset: 0, animated: false });
            }}
            style={{ marginRight: space.xl, minHeight: hit - 8, justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: tab === t ? quoteInk.gold : 'transparent' }}
          >
            <T variant={tab === t ? 'bodyStrong' : 'body'} style={{ color: tab === t ? quoteInk.text : quoteInk.muted }}>
              {LABEL[t]}
            </T>
          </Pressable>
        ))}
      </ScrollView>

      <View testID="quote-pager-host" style={{ flex: 1 }} onLayout={onLayout}>
        {quotes.length === 0 ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xxxl }}>
            <T variant="h3" style={{ color: quoteInk.text, textAlign: 'center' }}>
              {tab === 'saved' ? 'No favourites yet' : 'No quotes here yet'}
            </T>
            <T variant="body" style={{ color: quoteInk.muted, textAlign: 'center', marginTop: space.sm }}>
              {tab === 'saved' ? 'Tap the heart on a quote you like and it will wait for you here.' : 'More arrive with each update.'}
            </T>
          </View>
        ) : pageH > 0 ? (
          <FlatList
            ref={list}
            testID="quote-pager"
            data={quotes}
            keyExtractor={(q) => q.key}
            pagingEnabled
            showsVerticalScrollIndicator={false}
            initialScrollIndex={initial}
            getItemLayout={(_d, i) => ({ length: pageH, offset: pageH * i, index: i })}
            onMomentumScrollEnd={onScrollEnd}
            windowSize={3}
            renderItem={({ item }) => (
              <View testID={`quote-${item.key}`} style={{ height: pageH, backgroundColor: quoteCanvas[item.category].from, paddingHorizontal: space.xxxl - 2, justifyContent: 'center' }}>
                <T style={{ color: quoteInk.gold, fontFamily: fonts.serifBold, fontSize: 88, lineHeight: 64, height: 44 }} accessibilityElementsHidden importantForAccessibility="no">
                  {'\u201C'}
                </T>
                <T variant="display" style={{ color: quoteInk.text, fontFamily: fonts.serifItalic, fontSize: item.text.length > 160 ? 24 : 29, lineHeight: item.text.length > 160 ? 34 : 40, paddingRight: space.xxxl + space.lg }}>
                  {item.text}
                </T>
                <T variant="eyebrow" style={{ color: quoteInk.gold, marginTop: space.xl }}>
                  {item.author}
                </T>
                {item.source ? (
                  <T variant="small" style={{ color: quoteInk.muted, fontFamily: fonts.serifItalic, marginTop: space.xs }}>
                    {item.source}
                  </T>
                ) : null}
              </View>
            )}
          />
        ) : null}
        {current ? (
          <View style={{ position: 'absolute', right: space.lg, bottom: space.xxxl + space.lg, alignItems: 'center' }}>
            <Pressable
              testID="quote-favourite"
              accessibilityRole="button"
              accessibilityLabel={data.favourites.has(current.id) ? 'Remove from favourites' : 'Add to favourites'}
              accessibilityState={{ selected: data.favourites.has(current.id) }}
              onPress={() => favourite(current)}
              style={{ width: 48, height: 48, borderRadius: radius.pill, borderWidth: 1, borderColor: data.favourites.has(current.id) ? quoteInk.gold : 'rgba(242,235,221,0.35)', alignItems: 'center', justifyContent: 'center', marginBottom: space.md }}
            >
              <Icon name="heart" size={20} color={data.favourites.has(current.id) ? quoteInk.gold : quoteInk.text} />
            </Pressable>
            <Pressable testID="quote-copy" accessibilityRole="button" accessibilityLabel="Copy this quote" onPress={() => copy(current)} style={{ width: 48, height: 48, borderRadius: radius.pill, borderWidth: 1, borderColor: 'rgba(242,235,221,0.35)', alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="copy" size={20} color={quoteInk.text} />
            </Pressable>
          </View>
        ) : null}
      </View>

      {current ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.xxxl - 2, paddingBottom: space.lg }}>
          <T variant="caption" style={{ color: quoteInk.muted }} accessibilityLiveRegion="polite">
            {pos + 1} / {quotes.length}
          </T>
          {hinted && quotes.length > 1 ? (
            <T variant="caption" style={{ color: quoteInk.muted }}>
              Swipe up for the next
            </T>
          ) : null}
        </View>
      ) : null}
    </SafeAreaView>
  );
}

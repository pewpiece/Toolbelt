import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, View } from 'react-native';

import { Icon } from '@/features/common/Icon';
import { T } from '@/features/common/Typography';
import { Button, Card, EmptyState, ErrorState, ProgressBar, Screen, SectionHeader } from '@/features/common/ui';
import { useNav } from '@/features/common/useNav';
import { useQuery } from '@/features/common/useQuery';
import { BookCover } from '@/features/books/BookCover';
import { CodeStrip } from '@/features/items/CodeStrip';
import { QuoteTeaser } from '@/features/quotes/QuoteTeaser';
import { ShortcutRow } from '@/features/shortcuts/ShortcutRow';
import { useTheme } from '@/features/settings/theme';
import { buildFeed, dayKey, exploreCards, exploreIds } from '@/services/feed';
import { useCopy } from '@/store/copy';
import { getRepos } from '@/store/repos';
import { useSettings } from '@/store/settings';

import { ExploreCardView } from './ExploreCardView';

const PAGE = 20;

export default function FeedScreen() {
  const nav = useNav();
  const { colors, space, radius, fonts } = useTheme();
  const requestCopy = useCopy((s) => s.requestCopy);
  const os = useSettings((s) => s.shortcutOs);
  const today = dayKey(new Date());
  const [shown, setShown] = useState(PAGE);

  const { data, error, reload } = useQuery(() => buildFeed(getRepos(), new Date()), today);
  // Order of the endless stream: fixed for the day, so scrolling never reshuffles under your thumb.
  const ids = useMemo(() => exploreIds(getRepos(), new Date()), [today]); // eslint-disable-line react-hooks/exhaustive-deps
  const revision = data; // re-hydrate cards whenever the feed itself reloaded (pins, copies, new notes)
  const cards = useMemo(() => exploreCards(getRepos(), ids.slice(0, shown)), [ids, shown, revision]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;
  const { greeting, tip, continueLearning, startTrack, topics, pinned, quote, books, quickWins, collections, shortcutOfTheDay } = data;
  const empty = !tip && topics.length === 0 && pinned.length === 0;

  const header = (
    <View style={{ paddingHorizontal: space.xl }}>
      <T variant="eyebrow" color="muted" style={{ marginTop: space.md }}>
        {greeting.eyebrow}
      </T>
      <T variant="display" accessibilityRole="header" style={{ marginTop: space.xs }}>
        {greeting.title}
      </T>
      <Pressable
        testID="feed-search"
        accessibilityRole="search"
        accessibilityLabel="Search notes, commands and shortcuts"
        onPress={nav.searchLibrary}
        style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.rule, borderWidth: 1, borderRadius: radius.lg - 2, paddingHorizontal: space.lg, minHeight: 48, marginTop: space.lg }}
      >
        <Icon name="search" size={18} color="muted" />
        <T variant="body" color="muted" style={{ marginLeft: space.md }}>
          Search notes, commands, shortcuts
        </T>
      </Pressable>

      {empty ? <EmptyState title="Your library is empty" hint="Content installs on first launch. If this stays empty, restart the app." /> : null}

      {tip ? (
        <Card style={{ marginTop: space.xl }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T variant="eyebrow" color="accent">
              Tip of the day
            </T>
            <T variant="caption" color="muted">
              {tip.kind === 'item' ? tip.pack || 'Command' : `${tip.note.level} \u00B7 ${tip.note.readMinutes} min`}
            </T>
          </View>
          <T variant="h3" style={{ marginTop: space.sm }}>
            {tip.kind === 'item' ? tip.item.title : tip.note.title}
          </T>
          <T variant="reading" color="muted" style={{ marginTop: space.xs, marginBottom: space.md, fontSize: 15, lineHeight: 23 }}>
            {tip.kind === 'item' ? tip.item.description : tip.note.summary}
          </T>
          {tip.kind === 'item' ? (
            tip.item.type === 'checklist' ? (
              <Button label="Open checklist" variant="secondary" onPress={() => nav.item(tip.item)} />
            ) : (
              <CodeStrip
                code={tip.item.body}
                language={tip.item.language}
                prompt={tip.item.type === 'command' && !tip.item.body.includes('\n')}
                maxLines={5}
                onCopy={() => requestCopy(tip.item)}
                copyLabel={`Copy ${tip.item.title}`}
                copyTestID="tip-copy"
              />
            )
          ) : (
            <Button label={`Read \u00B7 ${tip.note.readMinutes} min`} variant="secondary" onPress={() => nav.note(tip.note)} testID="tip-read" />
          )}
        </Card>
      ) : null}

      {continueLearning ? (
        <>
          <SectionHeader title="Continue learning" actionLabel="Track" onAction={() => nav.track(continueLearning.track)} />
          <Pressable testID="continue-learning" accessibilityRole="button" accessibilityLabel={`Continue ${continueLearning.track.title}`} onPress={() => nav.note(continueLearning.next)}>
            <Card>
              <T variant="eyebrow" color="muted">
                Track
              </T>
              <T variant="h3" style={{ marginTop: space.xs, marginBottom: space.md }}>
                {continueLearning.track.title}
              </T>
              <ProgressBar value={continueLearning.track.done / Math.max(1, continueLearning.track.total)} label="Track progress" />
              <T variant="caption" color="muted" style={{ marginTop: space.sm }}>
                {continueLearning.track.done} of {continueLearning.track.total} notes · next: {continueLearning.next.title}
              </T>
            </Card>
          </Pressable>
        </>
      ) : startTrack ? (
        <>
          <SectionHeader title="Start a track" />
          <Pressable testID="start-track" accessibilityRole="button" accessibilityLabel={`Start ${startTrack.title}`} onPress={() => nav.track(startTrack)}>
            <Card>
              <T variant="h3">{startTrack.title}</T>
              <T variant="small" color="muted" style={{ marginTop: space.xs }}>
                {startTrack.description}
              </T>
              <T variant="caption" color="accent" style={{ marginTop: space.sm }}>
                {startTrack.total} notes, from the basics
              </T>
            </Card>
          </Pressable>
        </>
      ) : null}

      {topics.length > 0 ? (
        <>
          <SectionHeader title="Browse by topic" actionLabel="See all" onAction={() => nav.library()} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
            {topics.map((t) => (
              <Pressable
                key={t.slug}
                testID={`topic-${t.slug}`}
                accessibilityRole="button"
                accessibilityLabel={`${t.title}: ${t.count} ${t.kind === 'notes' ? 'notes' : t.kind}`}
                onPress={() => nav.topic(t)}
                style={{ width: '48.5%', marginBottom: space.md }}
              >
                <Card style={{ minHeight: 96, padding: space.md + 2 }}>
                  <T variant="code" color="accent" numberOfLines={1}>
                    {t.glyph}
                  </T>
                  <T variant="bodyStrong" style={{ marginTop: space.sm, fontFamily: fonts.serifBold }} numberOfLines={1}>
                    {t.title}
                  </T>
                  <T variant="caption" color="muted" numberOfLines={1}>
                    {t.count} · {t.tagline}
                  </T>
                </Card>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}

      {pinned.length > 0 ? (
        <>
          <SectionHeader title="Pinned" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} testID="pinned-row">
            {pinned.map((i) => (
              <Pressable key={i.id} testID={`pinned-${i.id}`} accessibilityRole="button" accessibilityLabel={`Open ${i.title}`} onPress={() => nav.item(i)} style={{ width: 168, marginRight: space.md }}>
                <Card style={{ minHeight: 104, padding: space.md + 2 }}>
                  <T variant="eyebrow" color="accent" style={{ fontSize: 10 }}>
                    {i.type}
                  </T>
                  <T variant="bodyStrong" numberOfLines={3} style={{ marginTop: space.xs }}>
                    {i.title}
                  </T>
                </Card>
              </Pressable>
            ))}
          </ScrollView>
        </>
      ) : null}

      {quote ? (
        <>
          <SectionHeader title="Quote of the day" actionLabel="Open Quotes" onAction={() => nav.quotes(quote)} />
          <QuoteTeaser quote={quote} onOpen={nav.quotes} cta={'Open Quotes \u2192'} testID="quote-of-the-day" />
        </>
      ) : null}

      {books.length > 0 ? (
        <>
          <SectionHeader title="On the bookshelf" actionLabel="All books" onAction={() => nav.topic({ slug: 'books', kind: 'books' })} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} testID="bookshelf">
            {books.map((b) => (
              <BookCover key={b.id} book={b} onPress={nav.book} />
            ))}
          </ScrollView>
        </>
      ) : null}

      {shortcutOfTheDay ? (
        <>
          <SectionHeader title="Shortcut of the day" actionLabel="All shortcuts" onAction={() => nav.topic({ slug: 'shortcuts', kind: 'shortcuts' })} />
          <Card style={{ paddingVertical: space.xs }}>
            <ShortcutRow shortcut={shortcutOfTheDay} os={os} showApp />
          </Card>
        </>
      ) : null}

      {quickWins.length > 0 ? (
        <>
          <SectionHeader title="Quick wins" />
          {quickWins.map((c, i) => (
            <ExploreCardView key={`qw-${i}`} card={c} />
          ))}
        </>
      ) : null}

      {collections.length > 0 ? (
        <>
          <SectionHeader title="Your collections" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {collections.map((c) => (
              <Pressable key={c.id} testID={`feed-collection-${c.id}`} accessibilityRole="button" accessibilityLabel={`${c.name}, ${c.itemCount} items`} onPress={() => nav.collection(c.id)} style={{ marginRight: space.md }}>
                <Card style={{ minWidth: 132, padding: space.md + 2 }}>
                  <T variant="bodyStrong">{c.name}</T>
                  <T variant="caption" color="muted">
                    {c.itemCount} {c.itemCount === 1 ? 'item' : 'items'}
                  </T>
                </Card>
              </Pressable>
            ))}
          </ScrollView>
        </>
      ) : null}

      {cards.length > 0 ? <SectionHeader title="More to explore" /> : null}
    </View>
  );

  return (
    <Screen>
      <FlatList
        testID="feed-list"
        data={cards}
        keyExtractor={(c, i) => `${c.kind}-${i}-${'item' in c ? c.item.id : 'note' in c ? c.note.id : 'shortcut' in c ? c.shortcut.id : 'book' in c ? c.book.id : c.quote.id}`}
        ListHeaderComponent={header}
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: space.xl }}>
            <ExploreCardView card={item} />
          </View>
        )}
        onEndReached={() => setShown((n) => (n < ids.length ? n + PAGE : n))}
        onEndReachedThreshold={0.6}
        contentContainerStyle={{ paddingBottom: space.huge * 2 }}
        ListFooterComponent={shown >= ids.length && ids.length > 0 ? <T variant="small" color="muted" style={{ textAlign: 'center', marginTop: space.lg }}>You have reached the end for today. Come back tomorrow.</T> : null}
      />
    </Screen>
  );
}

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';

import FeedScreen from '@/features/feed/FeedScreen';
import { aiPack, readingPack, shortcutPack } from '@/test/contentFixture';
import { useCopy } from '@/store/copy';

import { dayWithTip, freezeDate, unfreezeDate } from './dates';
import { routerState, resetRouter } from './expoRouterMock';
import { freshApp } from './harness';

jest.mock('expo-router', () => require('./expoRouterMock').expoRouterMock);
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));

function populated() {
  const repos = freshApp();
  repos.packs.apply(
    {
      name: 'Git',
      category: 'Daily dev work',
      version: '1',
      pinned: true,
      items: [
        { title: 'Stash changes', body: 'git stash', description: 'Save work in progress.', type: 'command', language: 'bash' },
        { title: 'Undo last commit', body: 'git reset --soft HEAD~1', description: 'Keeps your changes staged.', type: 'command', language: 'bash' },
      ],
    },
    { source: 'builtin' },
  );
  for (const p of [aiPack(), shortcutPack, readingPack]) repos.content.apply(p);
  return repos;
}

beforeEach(() => {
  resetRouter();
  (Clipboard.setStringAsync as jest.Mock).mockClear();
});
afterEach(unfreezeDate);

describe('Feed', () => {
  it('shows a gentle empty state on a fresh database', async () => {
    freshApp();
    await render(<FeedScreen />);
    expect(await screen.findByText('Your library is empty')).toBeTruthy();
  });

  it('greets by time of day', async () => {
    populated();
    freezeDate(new Date(2026, 11, 28, 19, 30));
    await render(<FeedScreen />);
    expect(await screen.findByText('Monday evening')).toBeTruthy();
    expect(screen.getByText(/What shall we/)).toBeTruthy();
  });

  it('search field opens the Library with the keyboard ready', async () => {
    populated();
    await render(<FeedScreen />);
    await fireEvent.press(await screen.findByTestId('feed-search'));
    expect(routerState.push).toHaveBeenCalledWith({ pathname: '/library', params: { focus: '1' } });
  });

  it('tip of the day can be a command, copied in one tap', async () => {
    const repos = populated();
    freezeDate(dayWithTip(false));
    await render(<FeedScreen />);
    await fireEvent.press(await screen.findByTestId('tip-copy'));
    await waitFor(() => expect(Clipboard.setStringAsync).toHaveBeenCalled());
    const copied = (Clipboard.setStringAsync as jest.Mock).mock.calls[0][0] as string;
    expect(['git stash', 'git reset --soft HEAD~1']).toContain(copied);
    const item = repos.items.list().find((i) => i.body === copied)!;
    expect(repos.items.get(item.id)!.useCount).toBe(1);
  });

  it('tip of the day can be a note, opened with Read', async () => {
    populated();
    freezeDate(dayWithTip(true));
    await render(<FeedScreen />);
    await fireEvent.press(await screen.findByTestId('tip-read'));
    expect(routerState.push).toHaveBeenCalledWith({ pathname: '/note/[slug]', params: { slug: expect.any(String) } });
  });

  it('topic tiles open the right screen for what they hold', async () => {
    populated();
    await render(<FeedScreen />);
    await fireEvent.press(await screen.findByTestId('topic-ai'));
    expect(routerState.push).toHaveBeenLastCalledWith({ pathname: '/topic/[slug]', params: { slug: 'ai' } });
    await fireEvent.press(screen.getByTestId('topic-shortcuts'));
    expect(routerState.push).toHaveBeenLastCalledWith('/shortcuts');
    await fireEvent.press(screen.getByTestId('topic-books'));
    expect(routerState.push).toHaveBeenLastCalledWith('/books');
  });

  it('suggests a track to start, then continues it once you have begun', async () => {
    const repos = populated();
    await render(<FeedScreen />);
    await fireEvent.press(await screen.findByTestId('start-track'));
    expect(routerState.push).toHaveBeenCalledWith({ pathname: '/track/[slug]', params: { slug: 'ai-from-zero' } });
    expect(screen.queryByTestId('continue-learning')).toBeNull();

    repos.library.setProgress(repos.library.noteBySlug('what-is-ai')!.id, 0.3);
    const second = await render(<FeedScreen />);
    expect(await second.findByTestId('continue-learning')).toBeTruthy();
    expect(second.queryByTestId('start-track')).toBeNull();
    expect(second.getByText(/next: What is AI\?/)).toBeTruthy();
    await fireEvent.press(second.getByTestId('continue-learning'));
    expect(routerState.push).toHaveBeenLastCalledWith({ pathname: '/note/[slug]', params: { slug: 'what-is-ai' } });
  });

  it('shows pinned items, the quote of the day, the bookshelf and your collections', async () => {
    const repos = populated();
    const c = repos.collections.create('Exam prep');
    await render(<FeedScreen />);
    const pinned = repos.items.pinned()[0];
    await fireEvent.press(await screen.findByTestId(`pinned-${pinned.id}`));
    expect(routerState.push).toHaveBeenLastCalledWith({ pathname: '/item/[id]', params: { id: String(pinned.id) } });

    await fireEvent.press(screen.getByTestId('quote-of-the-day'));
    expect(routerState.push).toHaveBeenLastCalledWith({ pathname: '/quotes', params: { id: expect.any(String) } });

    await fireEvent.press(within(screen.getByTestId('bookshelf')).getByTestId('book-deep-work'));
    expect(routerState.push).toHaveBeenLastCalledWith({ pathname: '/book/[slug]', params: { slug: 'deep-work' } });

    await fireEvent.press(screen.getByTestId(`feed-collection-${c.id}`));
    expect(routerState.push).toHaveBeenLastCalledWith({ pathname: '/collection/[id]', params: { id: String(c.id) } });
  });

  it('keeps going into a stream of mixed entries and says when it ends', async () => {
    populated();
    await render(<FeedScreen />);
    expect(await screen.findByText('More to explore')).toBeTruthy();
    expect(await screen.findByText(/You have reached the end for today/)).toBeTruthy();
  });

  it('a command in the stream can be copied; fill-in values are asked for first', async () => {
    const repos = populated();
    repos.items.create({ title: 'ignored: user items are not in the stream', body: 'x' });
    await render(<FeedScreen />);
    await screen.findByText('More to explore');
    expect(screen.queryByText('ignored: user items are not in the stream')).toBeNull();
    const item = repos.items.list().find((i) => i.source === 'builtin')!;
    await act(async () => {
      await useCopy.getState().requestCopy({ ...item, body: 'ssh {{user}}@{{host}}' });
    });
    expect(useCopy.getState().variables).toEqual(['user', 'host']);
    useCopy.getState().cancel();
  });
});

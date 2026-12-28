import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import GlossaryScreen from '@/features/library/GlossaryScreen';
import LibraryScreen from '@/features/library/LibraryScreen';
import PackScreen from '@/features/library/PackScreen';
import BookScreen from '@/features/books/BookScreen';
import BooksScreen from '@/features/books/BooksScreen';
import ShortcutsScreen from '@/features/shortcuts/ShortcutsScreen';
import { useSettings } from '@/store/settings';
import { aiPack, readingPack, shortcutPack } from '@/test/contentFixture';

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
      items: [
        { title: 'Stash changes', body: 'git stash', description: 'Save work in progress.', type: 'command', language: 'bash' },
        { title: 'gitignore patterns', body: 'node_modules/\n*.log', description: 'Common patterns.', type: 'snippet' },
        { title: 'Review checklist', body: '[ ] tests\n[ ] docs', description: 'Before merging.', type: 'checklist' },
      ],
    },
    { source: 'builtin' },
  );
  for (const p of [aiPack(), shortcutPack, readingPack]) repos.content.apply(p);
  return repos;
}

beforeEach(() => {
  resetRouter();
  useSettings.setState({ shortcutOs: 'windows' });
});

describe('Library', () => {
  it('browses topics, command packs and the glossary', async () => {
    const repos = populated();
    await render(<LibraryScreen />);
    expect(await screen.findByText('Topics')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('lib-topic-ai'));
    expect(routerState.push).toHaveBeenLastCalledWith({ pathname: '/topic/[slug]', params: { slug: 'ai' } });
    const git = repos.packs.findByName('Git')!;
    await fireEvent.press(screen.getByTestId(`lib-pack-${git.id}`));
    expect(routerState.push).toHaveBeenLastCalledWith({ pathname: '/pack/[id]', params: { id: String(git.id) } });
    await fireEvent.press(screen.getByTestId('lib-glossary'));
    expect(routerState.push).toHaveBeenLastCalledWith({ pathname: '/glossary', params: {} });
  });

  it('searches everything at once, grouped, and opens what you tap', async () => {
    populated();
    await render(<LibraryScreen />);
    await fireEvent.changeText(await screen.findByTestId('library-search'), 'transform');
    expect(await screen.findByText('Notes')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Notes: Transformers'));
    expect(routerState.push).toHaveBeenLastCalledWith({ pathname: '/note/[slug]', params: { slug: 'transformers' } });

    await fireEvent.changeText(screen.getByTestId('library-search'), 'palette');
    await fireEvent.press(await screen.findByLabelText('Shortcuts: Command palette'));
    expect(routerState.push).toHaveBeenLastCalledWith({ pathname: '/shortcuts', params: { app: 'VS Code' } });

    await fireEvent.changeText(screen.getByTestId('library-search'), 'newport');
    await fireEvent.press(await screen.findByLabelText('Books: Deep Work'));
    expect(routerState.push).toHaveBeenLastCalledWith({ pathname: '/book/[slug]', params: { slug: 'deep-work' } });

    await fireEvent.changeText(screen.getByTestId('library-search'), 'jacquard');
    await fireEvent.press(await screen.findByLabelText('Quotes: Ada Lovelace'));
    expect(routerState.push).toHaveBeenLastCalledWith({ pathname: '/quotes', params: { id: expect.any(String) } });

    await fireEvent.changeText(screen.getByTestId('library-search'), 'weight');
    await fireEvent.press(await screen.findByLabelText('Glossary: Weight'));
    expect(routerState.push).toHaveBeenLastCalledWith({ pathname: '/glossary', params: { q: 'Weight' } });

    await fireEvent.changeText(screen.getByTestId('library-search'), 'stash');
    expect(await screen.findByText('Commands')).toBeTruthy();
    expect(screen.getByText('Stash changes')).toBeTruthy();
  });

  it('says so when nothing matches, and the clear button brings the browse view back', async () => {
    populated();
    await render(<LibraryScreen />);
    await fireEvent.changeText(await screen.findByTestId('library-search'), 'zzzzqq');
    expect(await screen.findByText('No matches')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('library-clear'));
    expect(await screen.findByText('Topics')).toBeTruthy();
  });

  it('adopts a search handed over by a tag chip', async () => {
    populated();
    routerState.params = { q: 'jacquard' };
    await render(<LibraryScreen />);
    expect(await screen.findByLabelText('Quotes: Ada Lovelace')).toBeTruthy();
  });
});

describe('Pack page', () => {
  it('lists the pack as slips, filters by type, and handles a missing pack', async () => {
    const repos = populated();
    routerState.params = { id: String(repos.packs.findByName('Git')!.id) };
    await render(<PackScreen />);
    expect(await screen.findByText('Stash changes')).toBeTruthy();
    expect(screen.getByText('Review checklist')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('type-checklist'));
    await waitFor(() => expect(screen.queryByText('Stash changes')).toBeNull());
    expect(screen.getByText('Review checklist')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('type-all'));
    expect(await screen.findByText('Stash changes')).toBeTruthy();
  });

  it('handles an unknown pack', async () => {
    populated();
    routerState.params = { id: '999' };
    await render(<PackScreen />);
    expect(await screen.findByText('Pack not found')).toBeTruthy();
  });
});

describe('Glossary', () => {
  it('lists terms A to Z and filters them', async () => {
    populated();
    await render(<GlossaryScreen />);
    expect(await screen.findByText('Token')).toBeTruthy();
    expect(screen.getByText('Weight')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('glossary-filter'), 'adjusts');
    await waitFor(() => expect(screen.queryByText('Token')).toBeNull());
    expect(screen.getByText('Weight')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('glossary-filter'), 'qqq');
    expect(await screen.findByText('No terms found')).toBeTruthy();
  });
});

describe('Shortcuts', () => {
  it('shows keys for the chosen OS and remembers the choice', async () => {
    populated();
    await render(<ShortcutsScreen />);
    expect(await screen.findByLabelText('Control plus Shift plus P'.replace('Control', 'Ctrl'))).toBeTruthy();
    await fireEvent.press(screen.getByTestId('seg-mac'));
    expect(await screen.findByLabelText('Cmd plus Shift plus P'.replace('Cmd', 'command'))).toBeTruthy();
    expect(useSettings.getState().shortcutOs).toBe('mac');
    await fireEvent.press(screen.getByTestId('seg-linux'));
    expect(await screen.findByLabelText('Ctrl plus Shift plus P')).toBeTruthy(); // falls back to the Windows keys
  });

  it('switches apps and groups', async () => {
    populated();
    await render(<ShortcutsScreen />);
    await fireEvent.press(await screen.findByTestId('group-Editing'));
    await waitFor(() => expect(screen.queryByText('Command palette')).toBeNull());
    expect(screen.getByText('Move line up')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('app-Browser'));
    expect(await screen.findByText('Reopen closed tab')).toBeTruthy();
  });

  it('opens on the app it was asked for', async () => {
    populated();
    routerState.params = { app: 'Browser' };
    await render(<ShortcutsScreen />);
    expect(await screen.findByText('Reopen closed tab')).toBeTruthy();
  });

  it('has a friendly empty state', async () => {
    freshApp();
    await render(<ShortcutsScreen />);
    expect(await screen.findByText('No shortcuts yet')).toBeTruthy();
  });
});

describe('Books', () => {
  it('lists books by theme and opens one', async () => {
    populated();
    await render(<BooksScreen />);
    expect((await screen.findAllByText('Focus')).length).toBeGreaterThanOrEqual(1); // section header (and the cover's label)
    await fireEvent.press(screen.getByTestId('row-deep-work'));
    expect(routerState.push).toHaveBeenLastCalledWith({ pathname: '/book/[slug]', params: { slug: 'deep-work' } });
  });

  it('shows a book page: verdict, audience, key ideas, what to try, and your own notes', async () => {
    const repos = populated();
    routerState.params = { slug: 'deep-work' };
    await render(<BookScreen />);
    expect(await screen.findByText('Focus is a skill you can train.')).toBeTruthy();
    expect(screen.getByText('Anyone who works on a screen')).toBeTruthy();
    expect(screen.getByText('Schedule focus blocks')).toBeTruthy();
    expect(screen.getByText('Block 90 minutes tomorrow.')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('bookmark'));
    expect(repos.saved.saved('book')).toHaveLength(1);
    await fireEvent.changeText(screen.getByTestId('my-note-input'), 'try on Tuesday');
    await fireEvent.press(screen.getByTestId('my-note-save'));
    expect(await screen.findByText('try on Tuesday')).toBeTruthy();
  });

  it('handles a missing book and an empty shelf', async () => {
    freshApp();
    routerState.params = { slug: 'ghost' };
    await render(<BookScreen />);
    expect(await screen.findByText('Book not found')).toBeTruthy();
    await render(<BooksScreen />);
    expect(await screen.findByText('The shelf is empty')).toBeTruthy();
  });
});

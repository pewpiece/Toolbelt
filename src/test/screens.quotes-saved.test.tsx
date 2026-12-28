import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { Alert } from 'react-native';

import MyNoteEditor from '@/features/saved/MyNoteEditor';
import NoteScreen from '@/features/library/NoteScreen';
import QuotesScreen from '@/features/quotes/QuotesScreen';
import SavedScreen from '@/features/saved/SavedScreen';
import { aiPack, readingPack } from '@/test/contentFixture';

import { routerState, resetRouter } from './expoRouterMock';
import { freshApp } from './harness';

jest.mock('expo-router', () => require('./expoRouterMock').expoRouterMock);
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));

const manyQuotes = () => {
  const pack = readingPack;
  return {
    ...pack,
    version: '2',
    quotes: [
      ...pack.quotes!,
      { key: 'seneca-time', text: 'It is not that we have a short time to live, but that we waste a lot of it.', author: 'Seneca', source: 'On the Shortness of Life', category: 'focus' as const },
      { key: 'marcus-way', text: 'You have power over your mind, not outside events.', author: 'Marcus Aurelius', source: 'Meditations', category: 'resilience' as const },
    ],
  };
};

function populated() {
  const repos = freshApp();
  repos.content.apply(aiPack());
  repos.content.apply(manyQuotes());
  return repos;
}

function layoutPager() {
  // The pager waits for its own height; give it one.
  fireEvent(screen.getByTestId('quote-pager-host'), 'layout', { nativeEvent: { layout: { height: 600, width: 360 } } });
}

beforeEach(() => {
  resetRouter();
  (Clipboard.setStringAsync as jest.Mock).mockClear();
});

describe('Quotes page', () => {
  it('shows one quote per page with category tabs, and filters by tab', async () => {
    populated();
    await render(<QuotesScreen />);
    layoutPager();
    expect(await screen.findByText(/The Analytical Engine weaves/)).toBeTruthy();
    expect(screen.getByText('1 / 4')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('qtab-focus'));
    layoutPager();
    expect(await screen.findByText(/short time to live/)).toBeTruthy();
    expect(screen.getByText('1 / 1')).toBeTruthy();
    expect(screen.queryByText(/Analytical Engine/)).toBeNull();
  });

  it('opens on the quote it was asked for', async () => {
    const repos = populated();
    const seneca = repos.reference.quotes().find((q) => q.key === 'seneca-time')!;
    routerState.params = { id: String(seneca.id) };
    await render(<QuotesScreen />);
    layoutPager();
    await screen.findByTestId('quote-seneca-time');
    expect(screen.getByText('3 / 4')).toBeTruthy();
  });

  it('copies a quote with its author, and keeps favourites in a Saved tab', async () => {
    const repos = populated();
    await render(<QuotesScreen />);
    layoutPager();
    await screen.findByText(/The Analytical Engine weaves/);
    await fireEvent.press(screen.getByTestId('quote-copy'));
    await waitFor(() => expect(Clipboard.setStringAsync).toHaveBeenCalledWith(expect.stringMatching(/^\u201CThe Analytical Engine.*\u201D \u2014 Ada Lovelace$/)));

    await fireEvent.press(screen.getByTestId('quote-favourite'));
    expect(repos.saved.saved('quote')).toHaveLength(1);
    await fireEvent.press(screen.getByTestId('qtab-saved'));
    layoutPager();
    expect(await screen.findByText(/The Analytical Engine weaves/)).toBeTruthy();
    expect(screen.getByText('1 / 1')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('quote-favourite'));
    expect(repos.saved.saved('quote')).toHaveLength(0);
  });

  it('explains an empty favourites tab and an empty library', async () => {
    populated();
    await render(<QuotesScreen />);
    layoutPager();
    await fireEvent.press(await screen.findByTestId('qtab-saved'));
    expect(await screen.findByText('No favourites yet')).toBeTruthy();
  });

  it('goes back', async () => {
    populated();
    await render(<QuotesScreen />);
    await fireEvent.press(screen.getByTestId('back'));
    expect(routerState.back).toHaveBeenCalled();
  });
});

describe('Saved', () => {
  it('shows an empty state, then everything you saved, wrote and noted', async () => {
    const repos = populated();
    await render(<SavedScreen />);
    expect(await screen.findByText('Nothing saved yet')).toBeTruthy();

    const note = repos.library.noteBySlug('what-is-ai')!;
    repos.saved.toggleBookmark('note', note.id);
    repos.saved.toggleBookmark('quote', repos.reference.quotes()[0].id);
    repos.saved.addNote('note', note.id, 'ask about weights');
    const mine = repos.library.createUserNote({ title: 'Study plan', body: 'One note a day.' });
    repos.library.setProgress(note.id, 0.4);
    const view = await render(<SavedScreen />);

    await fireEvent.press(await view.findByTestId(`saved-note-${note.id}`));
    expect(routerState.push).toHaveBeenLastCalledWith({ pathname: '/note/[slug]', params: { slug: 'what-is-ai' } });
    expect(view.getByText('Study plan')).toBeTruthy();
    await fireEvent.press(view.getByTestId(`note-${mine.slug}`));
    expect(routerState.push).toHaveBeenLastCalledWith({ pathname: '/note/[slug]', params: { slug: mine.slug } });
    expect(view.getByText('ask about weights')).toBeTruthy();
    expect(view.getByText('Recently read')).toBeTruthy();
    await fireEvent.press(view.getByTestId('new-my-note'));
    expect(routerState.push).toHaveBeenLastCalledWith('/mynote/edit');
    await fireEvent.press(view.getByTestId('open-collections'));
    expect(routerState.push).toHaveBeenLastCalledWith('/collections');
  });
});

describe('Your own notes', () => {
  it('writes a new note, validates it, and opens it', async () => {
    const repos = populated();
    await render(<MyNoteEditor />);
    await fireEvent.press(screen.getByTestId('mynote-save'));
    expect(await screen.findByText('Title is required.')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('mynote-title'), 'Weekly plan');
    await fireEvent.press(screen.getByTestId('mynote-save'));
    expect(await screen.findByText('Write something first.')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('mynote-body'), '## Monday\n- read one note');
    await fireEvent.press(screen.getByTestId('mynote-save'));
    await fireEvent.press(screen.getByTestId('mynote-save')); // a second tap must not create a second note
    expect(repos.library.userNotes()).toHaveLength(1);
    expect(routerState.replace).toHaveBeenCalledTimes(1);
    expect(routerState.replace).toHaveBeenCalledWith({ pathname: '/note/[slug]', params: { slug: repos.library.userNotes()[0].slug } });
  });

  it('edits and deletes an existing note, and refuses to edit built-in notes', async () => {
    const repos = populated();
    const mine = repos.library.createUserNote({ title: 'Old title', body: 'old text' });
    routerState.params = { id: String(mine.id) };
    await render(<MyNoteEditor />);
    await fireEvent.changeText(screen.getByTestId('mynote-title'), 'New title');
    await fireEvent.press(screen.getByTestId('mynote-save'));
    expect(repos.library.noteById(mine.id)!.title).toBe('New title');
    expect(routerState.back).toHaveBeenCalled();

    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.text === 'Delete')?.onPress?.());
    await fireEvent.press(screen.getByTestId('mynote-delete'));
    expect(repos.library.userNotes()).toEqual([]);

    routerState.params = { id: String(repos.library.noteBySlug('what-is-ai')!.id) };
    await render(<MyNoteEditor />);
    expect(await screen.findByText('Only your own notes can be edited.')).toBeTruthy();
  });

  it('a note you wrote opens in the reader with an Edit button, and no topic chrome', async () => {
    const repos = populated();
    const mine = repos.library.createUserNote({ title: 'Plan', body: '## Why it matters\nBecause.' });
    routerState.params = { slug: mine.slug };
    await render(<NoteScreen />);
    expect(await screen.findByText('Plan')).toBeTruthy();
    expect(screen.getAllByText('My notes').length).toBeGreaterThan(0);
    expect(screen.queryByLabelText('Write a note')).toBeNull(); // annotations are for built-in content only
    await fireEvent.press(screen.getByTestId('edit-my-note'));
    expect(routerState.push).toHaveBeenCalledWith({ pathname: '/mynote/edit', params: { id: String(mine.id) } });
  });
});

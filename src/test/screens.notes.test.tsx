import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';

import ItemDetail from '../../app/item/[id]';
import NoteScreen from '@/features/library/NoteScreen';
import TopicScreen from '@/features/library/TopicScreen';
import TrackScreen from '@/features/library/TrackScreen';
import { useSettings } from '@/store/settings';
import { aiPack } from '@/test/contentFixture';

import { routerState, resetRouter } from './expoRouterMock';
import { freshApp } from './harness';

jest.mock('expo-router', () => require('./expoRouterMock').expoRouterMock);
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(async () => true) }));

function setup() {
  const repos = freshApp();
  repos.packs.apply({ name: 'Git', category: 'Daily dev work', version: '1', items: [{ title: 'Stash', body: 'git stash', description: 'Save work', type: 'command' }] }, { source: 'builtin' });
  const pack = aiPack();
  pack.notes![0] = { ...pack.notes![0], body: `${pack.notes![0].body}\n\n- first point\n- second point\n\n\`\`\`python\nprint("hi")\n\`\`\`` };
  repos.content.apply(pack);
  return repos;
}

beforeEach(() => {
  resetRouter();
  (Clipboard.setStringAsync as jest.Mock).mockClear();
});

describe('Note reader', () => {
  it('shows the note anatomy: one line, sections, margin note, level, reading time', async () => {
    setup();
    routerState.params = { slug: 'what-is-ai' };
    await render(<NoteScreen />);
    expect(await screen.findByText('What is AI?')).toBeTruthy();
    expect(screen.getByText('In one line')).toBeTruthy();
    expect(screen.getByText('Software that learns patterns.')).toBeTruthy();
    expect(screen.getByText('Why it matters')).toBeTruthy();
    expect(screen.getByText('How it works')).toBeTruthy();
    expect(screen.getByText('Common mistake')).toBeTruthy();
    expect(screen.getByText('first point')).toBeTruthy();
    expect(screen.getByText('Basics')).toBeTruthy();
    expect(screen.getByText('3 min read')).toBeTruthy();
    expect(screen.queryByText('Check current docs')).toBeNull();
  });

  it('flags fast-moving topics', async () => {
    setup();
    routerState.params = { slug: 'transformers' };
    await render(<NoteScreen />);
    expect(await screen.findByText('Check current docs')).toBeTruthy();
  });

  it('opens a glossary sheet when a term is tapped', async () => {
    setup();
    routerState.params = { slug: 'what-is-ai' };
    await render(<NoteScreen />);
    await fireEvent.press(await screen.findByLabelText('weight: tap for the meaning'));
    expect(await screen.findByText('A number the model adjusts while learning.')).toBeTruthy();
    expect(screen.getByText('Glossary')).toBeTruthy();
    await fireEvent.press(screen.getByText('Got it'));
    await waitFor(() => expect(screen.queryByText('A number the model adjusts while learning.')).toBeNull());
  });

  it('marks a note read and unread, and moves it to the next step of its track', async () => {
    const repos = setup();
    routerState.params = { slug: 'what-is-ai' };
    await render(<NoteScreen />);
    await fireEvent.press(await screen.findByTestId('mark-read'));
    const id = repos.library.noteBySlug('what-is-ai')!.id;
    expect(repos.library.progress(id).status).toBe('done');
    expect(await screen.findByText(/Read\. Mark as unread/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('mark-read'));
    expect(repos.library.progress(id).status).toBe('new');

    await fireEvent.press(screen.getByTestId('next-in-track'));
    expect(routerState.push).toHaveBeenCalledWith({ pathname: '/note/[slug]', params: { slug: 'neural-networks' } });
  });

  it('remembers how far you scrolled when you leave', async () => {
    const repos = setup();
    routerState.params = { slug: 'what-is-ai' };
    const view = await render(<NoteScreen />);
    const scroll = await screen.findByTestId('note-scroll');
    await fireEvent.scroll(scroll, { nativeEvent: { contentOffset: { y: 300 }, layoutMeasurement: { height: 400 }, contentSize: { height: 1000 } } });
    await view.unmount();
    expect(repos.library.progress(repos.library.noteBySlug('what-is-ai')!.id)).toEqual({ status: 'reading', percent: 0.7 });
  });

  it('saves the note and keeps the reader\'s own notes on it', async () => {
    const repos = setup();
    routerState.params = { slug: 'what-is-ai' };
    await render(<NoteScreen />);
    await fireEvent.press(await screen.findByTestId('bookmark'));
    const id = repos.library.noteBySlug('what-is-ai')!.id;
    expect(repos.saved.isBookmarked('note', id)).toBe(true);

    await fireEvent.press(screen.getByTestId('my-note-save'));
    expect(await screen.findByText('Write something first.')).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('my-note-input'), 'explain this to my sister');
    await fireEvent.press(screen.getByTestId('my-note-save'));
    expect(await screen.findByText('explain this to my sister')).toBeTruthy();
    expect(repos.saved.notesFor('note', id)).toHaveLength(1);
    await fireEvent.press(screen.getByLabelText('Delete this note'));
    expect(repos.saved.notesFor('note', id)).toHaveLength(0);
  });

  it('shows linked commands under "Try it", and related notes under "Go deeper"', async () => {
    setup();
    routerState.params = { slug: 'neural-networks' };
    await render(<NoteScreen />);
    expect(await screen.findByText('Try it')).toBeTruthy();
    expect(screen.getByText('Stash')).toBeTruthy();
    expect(screen.getByText('Go deeper')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('note-what-is-ai'));
    expect(routerState.push).toHaveBeenCalledWith({ pathname: '/note/[slug]', params: { slug: 'what-is-ai' } });
  });

  it('changes theme and text size from the reading options', async () => {
    setup();
    routerState.params = { slug: 'what-is-ai' };
    await render(<NoteScreen />);
    await fireEvent.press(await screen.findByTestId('reading-options'));
    await fireEvent.press(await screen.findByTestId('reading-theme-sepia'));
    await fireEvent.press(screen.getByTestId('reading-size-18'));
    expect(useSettings.getState()).toMatchObject({ themeMode: 'sepia', fontSize: 18 });
    useSettings.setState({ themeMode: 'system', fontSize: 15 });
  });

  it('says so when the note does not exist', async () => {
    setup();
    routerState.params = { slug: 'ghost' };
    await render(<NoteScreen />);
    expect(await screen.findByText('Note not found')).toBeTruthy();
  });
});

describe('Topic page', () => {
  it('lists tracks and notes and filters by level', async () => {
    setup();
    routerState.params = { slug: 'ai' };
    await render(<TopicScreen />);
    expect(await screen.findByText('AI')).toBeTruthy();
    expect(screen.getByText('AI from zero')).toBeTruthy();
    expect(screen.getByText('0 of 3 notes read')).toBeTruthy();
    expect(screen.getByText('What is AI?')).toBeTruthy();
    expect(screen.getByText('Transformers')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('level-advanced'));
    await waitFor(() => expect(screen.queryByText('What is AI?')).toBeNull());
    expect(screen.getByText('Transformers')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('level-advanced')); // tapping again clears the filter
    expect(await screen.findByText('What is AI?')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('track-ai-from-zero'));
    expect(routerState.push).toHaveBeenCalledWith({ pathname: '/track/[slug]', params: { slug: 'ai-from-zero' } });
  });

  it('shows a friendly state for an unknown topic', async () => {
    setup();
    routerState.params = { slug: 'nope' };
    await render(<TopicScreen />);
    expect(await screen.findByText('Topic not found')).toBeTruthy();
  });
});

describe('Track page', () => {
  it('shows steps with their status and continues from the first unread step', async () => {
    const repos = setup();
    repos.library.setDone(repos.library.noteBySlug('what-is-ai')!.id, true);
    routerState.params = { slug: 'ai-from-zero' };
    await render(<TrackScreen />);
    expect(await screen.findByText('AI from zero')).toBeTruthy();
    expect(screen.getByText('1 of 3 notes read')).toBeTruthy();
    expect(screen.getByLabelText('1. What is AI?. Read')).toBeTruthy();
    expect(screen.getByLabelText('2. Neural networks. Not started')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('track-continue'));
    expect(routerState.push).toHaveBeenCalledWith({ pathname: '/note/[slug]', params: { slug: 'neural-networks' } });
  });

  it('says the track is complete when every note is read', async () => {
    const repos = setup();
    for (const n of repos.library.allNotes()) repos.library.setDone(n.id, true);
    routerState.params = { slug: 'ai-from-zero' };
    await render(<TrackScreen />);
    expect(await screen.findByText('Track complete')).toBeTruthy();
    expect(screen.queryByTestId('track-continue')).toBeNull();
  });
});

describe('Command detail (restyled)', () => {
  it('shows the notes that explain a command, saves it, and keeps notes on it', async () => {
    const repos = setup();
    const stash = repos.items.list()[0];
    routerState.params = { id: String(stash.id) };
    await render(<ItemDetail />);
    expect(await screen.findByText('Understand it')).toBeTruthy();
    expect(screen.getByText('Neural networks')).toBeTruthy();
    expect(screen.getByText('Git')).toBeTruthy(); // pack name as the eyebrow
    await fireEvent.press(screen.getByTestId('bookmark'));
    expect(repos.saved.isBookmarked('item', stash.id)).toBe(true);
    await fireEvent.changeText(screen.getByTestId('my-note-input'), 'use before switching branches');
    await fireEvent.press(screen.getByTestId('my-note-save'));
    expect(await screen.findByText('use before switching branches')).toBeTruthy();
  });
});

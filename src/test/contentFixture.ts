import type { ContentPack } from '@/data/contentTypes';

const body = (extra = '') =>
  `## Why it matters\nBecause [[weight]] matters.\n\n## How it works\nStep by step. ${extra}\n\n> Common mistake: skipping the basics.`;

/** A small content pack used by tests. */
export function aiPack(version = '1', over: Partial<ContentPack> = {}): ContentPack {
  return {
    id: 'ai',
    version,
    topic: { slug: 'ai', title: 'AI', tagline: 'Basics to advanced', glyph: '{ai}', position: 1 },
    notes: [
      { slug: 'what-is-ai', title: 'What is AI?', summary: 'Software that learns patterns.', body: body(), level: 'basics', minutes: 3, related: ['neural-networks'] },
      { slug: 'neural-networks', title: 'Neural networks', summary: 'Many tunable dials.', body: body('Layers.'), level: 'intermediate', minutes: 5, related: ['what-is-ai'], commands: ['Git::Stash'] },
      { slug: 'transformers', title: 'Transformers', summary: 'Attention everywhere.', body: body('Attention.'), level: 'advanced', minutes: 8, fastMoving: true },
    ],
    terms: [
      { term: 'Weight', definition: 'A number the model adjusts while learning.' },
      { term: 'Token', definition: 'A small piece of text a model reads.' },
    ],
    tracks: [{ slug: 'ai-from-zero', title: 'AI from zero', description: 'Start here.', steps: ['what-is-ai', 'neural-networks', 'transformers'] }],
    ...over,
  };
}

export const shortcutPack: ContentPack = {
  id: 'shortcuts',
  version: '1',
  topic: { slug: 'shortcuts', title: 'Shortcuts', tagline: 'Windows, Mac, Linux', glyph: 'Ctrl K', kind: 'shortcuts', position: 5 },
  shortcuts: [
    { app: 'VS Code', group: 'Essentials', action: 'Command palette', win: 'Ctrl+Shift+P', mac: 'Cmd+Shift+P' },
    { app: 'VS Code', group: 'Essentials', action: 'Quick open file', win: 'Ctrl+P', mac: 'Cmd+P', linux: 'Ctrl+P' },
    { app: 'VS Code', group: 'Editing', action: 'Move line up', win: 'Alt+Up', mac: 'Option+Up' },
    { app: 'Browser', group: 'Tabs', action: 'Reopen closed tab', win: 'Ctrl+Shift+T', mac: 'Cmd+Shift+T' },
  ],
};

export const readingPack: ContentPack = {
  id: 'reading',
  version: '1',
  topic: { slug: 'books', title: 'Books', tagline: 'Short summaries', glyph: 'Aa', kind: 'books', position: 6 },
  books: [
    { slug: 'deep-work', title: 'Deep Work', author: 'Cal Newport', category: 'Focus', cover: '#4A4A6A', oneLine: 'Focus is a skill you can train.', audience: 'Anyone who works on a screen', keyIdeas: ['Schedule focus blocks', 'Cut shallow work', 'Rest on purpose'], apply: 'Block 90 minutes tomorrow.' },
  ],
  quotes: [
    { key: 'lovelace-loom', text: 'The Analytical Engine weaves algebraical patterns just as the Jacquard loom weaves flowers and leaves.', author: 'Ada Lovelace', source: 'Notes on the Analytical Engine, 1843', category: 'tech' },
    { key: 'knuth-optim', text: 'Premature optimization is the root of all evil.', author: 'Donald Knuth', source: 'Structured Programming with go to Statements, 1974', category: 'craft' },
  ],
};

import { aiPack, readingPack, shortcutPack } from '@/test/contentFixture';

import { contentSetIssues, noteQualityIssues, parseKeys, quoteQualityIssues, validateContentPack } from '../validate';

const errorsOf = (raw: unknown) => {
  const r = validateContentPack(raw);
  return r.ok ? [] : r.errors;
};

describe('validateContentPack', () => {
  it('accepts valid packs', () => {
    for (const p of [aiPack(), shortcutPack, readingPack]) expect(validateContentPack(p).ok).toBe(true);
  });

  it('rejects non-objects and collects every problem', () => {
    expect(errorsOf([])).toEqual(['Content file must be a JSON object.']);
    expect(errorsOf({}).length).toBeGreaterThanOrEqual(2);
  });

  it.each([
    ['bad id', { ...aiPack(), id: 'Not A Slug' }, /"id" must be/],
    ['no version', { ...aiPack(), version: '' }, /"version" is required/],
    ['notes without topic', { ...aiPack(), topic: undefined }, /Notes need a "topic"/],
    ['tracks without topic', { id: 'x', version: '1', tracks: [{ slug: 't', title: 'T', description: '', steps: ['a'] }] }, /Tracks need a "topic"/],
    ['bad level', { ...aiPack(), notes: [{ ...aiPack().notes![0], level: 'expert' }] }, /level must be/],
    ['reserved slug', { ...aiPack(), notes: [{ ...aiPack().notes![0], slug: 'my-note' }] }, /not starting with "my-"/],
    ['duplicate slug', { ...aiPack(), notes: [aiPack().notes![0], aiPack().notes![0]] }, /duplicate "what-is-ai"/],
    ['minutes out of range', { ...aiPack(), notes: [{ ...aiPack().notes![0], minutes: 0 }] }, /minutes must be/],
    ['related not strings', { ...aiPack(), notes: [{ ...aiPack().notes![0], related: [1] }] }, /related must be an array of strings/],
    ['short glyph limit', { ...aiPack(), topic: { ...aiPack().topic!, glyph: 'x'.repeat(13) } }, /glyph/],
    ['empty track steps', { ...aiPack(), tracks: [{ slug: 't', title: 'T', description: '', steps: [] }] }, /steps must be a non-empty/],
    ['repeated track step', { ...aiPack(), tracks: [{ slug: 't', title: 'T', description: '', steps: ['a', 'a'] }] }, /appears twice/],
    ['shortcut without mac keys', { ...shortcutPack, shortcuts: [{ app: 'A', group: 'G', action: 'x', win: 'Ctrl+X' }] }, /"mac" is required/],
    ['shortcut keys malformed', { ...shortcutPack, shortcuts: [{ app: 'A', group: 'G', action: 'x', win: 'Ctrl++', mac: 'Cmd+X' }] }, /keys look wrong/],
    ['duplicate shortcut', { ...shortcutPack, shortcuts: [shortcutPack.shortcuts![0], shortcutPack.shortcuts![0]] }, /duplicate/],
    ['book cover colour', { ...readingPack, books: [{ ...readingPack.books![0], cover: 'blue' }] }, /cover must be/],
    ['book key ideas count', { ...readingPack, books: [{ ...readingPack.books![0], keyIdeas: ['one'] }] }, /keyIdeas must be 3 to 8/],
    ['quote category', { ...readingPack, quotes: [{ ...readingPack.quotes![0], category: 'sport' }] }, /category must be one of/],
    ['quote too long', { ...readingPack, quotes: [{ ...readingPack.quotes![0], text: 'x'.repeat(401) }] }, /text is required/],
    ['non-array list', { ...aiPack(), terms: 'nope' }, /"terms" must be an array/],
  ])('rejects: %s', (_label, raw, message) => {
    expect(errorsOf(raw).join('\n')).toMatch(message);
  });
});

describe('parseKeys', () => {
  it('splits chords and sequences', () => {
    expect(parseKeys('Ctrl+Shift+P')).toEqual([['Ctrl', 'Shift', 'P']]);
    expect(parseKeys('Ctrl+K Z')).toEqual([['Ctrl', 'K'], ['Z']]);
    expect(parseKeys('F2')).toEqual([['F2']]);
  });
});

describe('quality checks for built-in content', () => {
  const good = aiPack().notes![0];
  const long = (n: number) => `## Why it matters\n${'Plain words about the topic. '.repeat(n)}\n\n## How it works\nSteps.\n\n## Example\nLook.\n\n> Common mistake: rushing.`;

  it('passes a complete note', () => {
    expect(noteQualityIssues({ ...good, body: long(25), minutes: 3 })).toEqual([]);
  });

  it('flags missing sections, thin and over-long notes, bad summaries, wrong minutes and filler words', () => {
    const issues = (over: object) => noteQualityIssues({ ...good, body: long(25), minutes: 3, ...over }).join('\n');
    expect(issues({ body: 'Just text.' })).toMatch(/Why it matters[\s\S]*How it works[\s\S]*Common mistake[\s\S]*example[\s\S]*only/);
    expect(issues({ body: long(200) })).toMatch(/maximum 800/);
    expect(issues({ summary: 'Short.' })).toMatch(/too short/);
    expect(issues({ summary: 'A fine long sentence without ending' })).toMatch(/full stop/);
    expect(issues({ minutes: 20 })).toMatch(/reads in about/);
    expect(issues({ body: `${long(25)}\nWe leverage synergy.` })).toMatch(/jargon-y/);
  });

  it('requires a source on every quote', () => {
    expect(quoteQualityIssues({ ...readingPack.quotes![0], source: '' })).toHaveLength(1);
    expect(quoteQualityIssues(readingPack.quotes![0])).toEqual([]);
  });
});

describe('contentSetIssues', () => {
  it('passes a consistent set and reports dangling references and duplicates', () => {
    const refs = new Set(['Git::Stash']);
    expect(contentSetIssues([aiPack()], refs)).toEqual([]);
    const broken = aiPack('1', {
      notes: [
        { ...aiPack().notes![0], related: ['ghost', 'what-is-ai'], commands: ['Nope::Missing'], body: '## Why it matters\n[[unknown term]]' },
        aiPack().notes![0],
      ],
      tracks: [{ slug: 't', title: 'T', description: '', steps: ['ghost-step'] }],
    });
    const out = contentSetIssues([broken, aiPack()], refs).join('\n');
    expect(out).toMatch(/duplicate note slug "what-is-ai"/);
    expect(out).toMatch(/related "ghost" does not exist/);
    expect(out).toMatch(/relates to itself/);
    expect(out).toMatch(/command "Nope::Missing" does not exist/);
    expect(out).toMatch(/glossary term "unknown term" is not defined/);
    expect(out).toMatch(/step "ghost-step" does not exist/);
  });
});

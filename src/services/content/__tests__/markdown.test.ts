import { parseBody, parseInline, plainText, termKeys } from '../markdown';

describe('parseInline', () => {
  it('parses bold, italic, code and glossary terms', () => {
    expect(parseInline('a **b** *c* `d` [[weight]] and [[weights|weight]].')).toEqual([
      { t: 'text', s: 'a ' },
      { t: 'bold', s: 'b' },
      { t: 'text', s: ' ' },
      { t: 'italic', s: 'c' },
      { t: 'text', s: ' ' },
      { t: 'code', s: 'd' },
      { t: 'text', s: ' ' },
      { t: 'term', s: 'weight', key: 'weight' },
      { t: 'text', s: ' and ' },
      { t: 'term', s: 'weights', key: 'weight' },
      { t: 'text', s: '.' },
    ]);
  });

  it('leaves unmatched markers as plain text', () => {
    expect(parseInline('2 * 3 = 6 and [[open')).toEqual([{ t: 'text', s: '2 * 3 = 6 and [[open' }]);
    expect(parseInline('')).toEqual([]);
  });
});

describe('parseBody', () => {
  const body = [
    '## Why it matters',
    'First line',
    'continues here.',
    '',
    '### Detail',
    '- one',
    '- two with `code`',
    '',
    '1. first',
    '2. second',
    '',
    '```python',
    'x = 1',
    '',
    'print(x)',
    '```',
    '> Common mistake: doing it twice.',
    '> Just a note',
  ].join('\n');

  it('builds headings, joined paragraphs, lists, fenced code and callouts', () => {
    const blocks = parseBody(body);
    expect(blocks.map((b) => b.t)).toEqual(['h2', 'p', 'h3', 'ul', 'ol', 'code', 'callout', 'callout']);
    expect(blocks[1]).toEqual({ t: 'p', inline: [{ t: 'text', s: 'First line continues here.' }] });
    expect(blocks[3]).toMatchObject({ t: 'ul', items: [[{ t: 'text', s: 'one' }], [{ t: 'text', s: 'two with ' }, { t: 'code', s: 'code' }]] });
    expect(blocks[5]).toEqual({ t: 'code', lang: 'python', text: 'x = 1\n\nprint(x)' });
    expect(blocks[6]).toMatchObject({ t: 'callout', label: 'Common mistake' });
    expect(blocks[7]).toMatchObject({ t: 'callout', label: 'Note' });
  });

  it('handles an unclosed code fence and Windows line endings without hanging', () => {
    expect(parseBody('```js\nlet a = 1;')).toEqual([{ t: 'code', lang: 'js', text: 'let a = 1;' }]);
    expect(parseBody('## A\r\n\r\ntext\r\n').map((b) => b.t)).toEqual(['h2', 'p']);
    expect(parseBody('')).toEqual([]);
  });
});

describe('helpers', () => {
  it('lists glossary keys, lower-cased and unique', () => {
    expect(termKeys('[[Weight]] [[weights|weight]] [[Bias]]')).toEqual(['weight', 'bias']);
  });
  it('produces plain text without markup or code', () => {
    expect(plainText('## Head\nSome **bold** [[weights|weight]] text.\n```\ncode here\n```\n> Tip: more.')).toBe('Head Some bold weights text. Tip: more.');
  });
});

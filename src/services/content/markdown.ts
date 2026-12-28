/**
 * The small Markdown dialect used in notes. Deliberately tiny, so every note renders the same way and
 * the reader needs no library:
 *   ## Heading / ### Sub-heading
 *   paragraphs separated by a blank line
 *   - bullet / 1. numbered items (one line each)
 *   ```lang ... ``` fenced code
 *   > Label: text            a margin note ("Common mistake", "Tip", "Note")
 *   **bold**  *italic*  `code`  [[glossary term]]  [[shown text|glossary term]]
 */
export type Inline =
  | { t: 'text'; s: string }
  | { t: 'bold'; s: string }
  | { t: 'italic'; s: string }
  | { t: 'code'; s: string }
  | { t: 'term'; s: string; key: string };

export type Block =
  | { t: 'h2' | 'h3'; inline: Inline[] }
  | { t: 'p'; inline: Inline[] }
  | { t: 'ul' | 'ol'; items: Inline[][] }
  | { t: 'code'; lang: string; text: string }
  | { t: 'callout'; label: string; inline: Inline[] };

const INLINE = /(\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`|\[\[[^\]\n]+\]\])/g;

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    const idx = m.index ?? 0;
    if (idx > last) out.push({ t: 'text', s: text.slice(last, idx) });
    const tok = m[0];
    if (tok.startsWith('**')) out.push({ t: 'bold', s: tok.slice(2, -2) });
    else if (tok.startsWith('[[')) {
      const inner = tok.slice(2, -2);
      const [shown, key] = inner.includes('|') ? (inner.split('|', 2) as [string, string]) : [inner, inner];
      out.push({ t: 'term', s: shown.trim(), key: key.trim() });
    } else if (tok.startsWith('`')) out.push({ t: 'code', s: tok.slice(1, -1) });
    else out.push({ t: 'italic', s: tok.slice(1, -1) });
    last = idx + tok.length;
  }
  if (last < text.length) out.push({ t: 'text', s: text.slice(last) });
  return out;
}

export function parseBody(body: string): Block[] {
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ t: 'p', inline: parseInline(para.join(' ').trim()) });
    para = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^```/.test(line)) {
      flush();
      const lang = line.slice(3).trim();
      const code: string[] = [];
      for (i++; i < lines.length && !/^```/.test(lines[i]); i++) code.push(lines[i]);
      blocks.push({ t: 'code', lang, text: code.join('\n') });
    } else if (/^## /.test(line)) {
      flush();
      blocks.push({ t: 'h2', inline: parseInline(line.slice(3).trim()) });
    } else if (/^### /.test(line)) {
      flush();
      blocks.push({ t: 'h3', inline: parseInline(line.slice(4).trim()) });
    } else if (/^> /.test(line)) {
      flush();
      const text = line.slice(2).trim();
      const m = text.match(/^([A-Z][A-Za-z ]{1,24}):\s+(.*)$/);
      blocks.push({ t: 'callout', label: m ? m[1] : 'Note', inline: parseInline(m ? m[2] : text) });
    } else if (/^- /.test(line) || /^\d+\. /.test(line)) {
      flush();
      const ordered = /^\d+\. /.test(line);
      const items: Inline[][] = [];
      for (; i < lines.length && (ordered ? /^\d+\. /.test(lines[i]) : /^- /.test(lines[i])); i++) {
        items.push(parseInline(lines[i].replace(ordered ? /^\d+\. / : /^- /, '').trim()));
      }
      i--;
      blocks.push({ t: ordered ? 'ol' : 'ul', items });
    } else if (line.trim() === '') {
      flush();
    } else {
      para.push(line.trim());
    }
  }
  flush();
  return blocks;
}

/** Every glossary key a body links to, lower-cased and unique. */
export function termKeys(body: string): string[] {
  const keys = new Set<string>();
  for (const m of body.matchAll(/\[\[([^\]\n]+)\]\]/g)) {
    const inner = m[1];
    keys.add((inner.includes('|') ? inner.split('|', 2)[1] : inner).trim().toLowerCase());
  }
  return [...keys];
}

/** Plain text of a body (markup removed), for word counts and previews. */
export function plainText(body: string): string {
  return body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^#{2,3} /gm, '')
    .replace(/^> /gm, '')
    .replace(/\[\[([^\]\n]+)\]\]/g, (_m, inner: string) => inner.split('|')[0])
    .replace(/[*`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

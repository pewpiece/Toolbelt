#!/usr/bin/env node
// Regenerates assets/content/index.ts from the *.json files in assets/content.
// Metro needs static imports, so every content file must be listed there (a test enforces it).
// Usage: npm run content:index
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..', 'assets', 'content');
const files = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .map((f) => f.slice(0, -'.json'.length))
  .sort();

const ident = (name) => {
  const [first, ...rest] = name.split('-');
  return first + rest.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('');
};

const lines = [
  '// Generated list of built-in content files (notes, shortcuts, books, quotes).',
  '// Metro needs static imports, so every assets/content/*.json file must be listed here',
  '// (a test enforces it). Regenerate with: npm run content:index',
  '',
  ...files.map((f) => `import ${ident(f)} from './${f}.json';`),
  '',
  'export const BUILTIN_CONTENT: unknown[] = [',
  ...files.map((f) => `  ${ident(f)},`),
  '];',
  '',
];
fs.writeFileSync(path.join(dir, 'index.ts'), lines.join('\n'));
console.log(`assets/content/index.ts: ${files.length} files`);

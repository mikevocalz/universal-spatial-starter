import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// The register allows at most two bentos per route and never two in a row
// (master prompt W1). A route's screen lives in one file, so the check runs
// per file: count the <BentoGrid elements, and flag one that opens right
// after another closes with only whitespace or comments between them.

const repo = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const roots = ['packages/app/screens', 'packages/app/storefront', 'apps/web/app', 'apps/mobile/app'].map((dir) => join(repo, dir));
const skip = new Set(['node_modules', '.next', '.expo', 'dist', 'build']);

// Assembled at runtime so this file never contains the tag it searches for.
const TAG = ['<', 'Bento', 'Grid'].join('');
const CLOSE = ['</', 'Bento', 'Grid>'].join('');
const OPEN = new RegExp(`${TAG}(?![\\w.])`, 'g');

function sources(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) sources(path, out);
    else if (/\.(tsx|jsx)$/.test(entry.name) && !/\.(test|spec|stories)\.[jt]sx$/.test(entry.name)) out.push(path);
  }
  return out;
}

/** Index just past the opening tag that starts at `start`, skipping braces and quoted attribute values. */
function endOfOpeningTag(source: string, start: number): { end: number; selfClosing: boolean } {
  let depth = 0;
  let quote: string | null = null;
  for (let i = start + TAG.length; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      if (ch === quote && source[i - 1] !== '\\') quote = null;
    } else if (ch === '"' || ch === "'" || ch === '`') quote = ch;
    else if (ch === '{') depth++;
    else if (ch === '}') depth--;
    else if (depth === 0 && ch === '>') return { end: i + 1, selfClosing: source[i - 1] === '/' };
  }
  return { end: source.length, selfClosing: true };
}

/** Skips whitespace and `{/* *\/}` comments; anything else between two elements is content. */
function skipTrivia(source: string, from: number): number {
  let i = from;
  for (;;) {
    const rest = source.slice(i);
    const match = /^(?:\s+|\{\s*\/\*[\s\S]*?\*\/\s*\})/.exec(rest);
    if (!match || match[0].length === 0) return i;
    i += match[0].length;
  }
}

function placementProblems(source: string, file: string): string[] {
  const problems: string[] = [];
  const opens = [...source.matchAll(OPEN)].map((m) => m.index);
  if (opens.length > 2) problems.push(`${file} renders ${opens.length} BentoGrid elements; a route may have at most two`);

  for (const start of opens) {
    const { end, selfClosing } = endOfOpeningTag(source, start);
    const close = selfClosing ? end : source.indexOf(CLOSE, end);
    if (close === -1) continue;
    const after = skipTrivia(source, selfClosing ? end : close + CLOSE.length);
    if (source.startsWith(TAG, after) && !/[\w.]/.test(source[after + TAG.length] ?? '')) {
      const line = source.slice(0, after).split('\n').length;
      problems.push(`${file}:${line} BentoGrid follows another BentoGrid with nothing between them; separate them with other content`);
    }
  }
  return problems;
}

const grid = (register: string, closing: 'self' | 'pair' = 'self') =>
  closing === 'self'
    ? `${TAG} register="${register}" modules={modules.filter((m) => m.span.cols > 4)} />`
    : `${TAG} register="${register}" modules={b}>{null}${CLOSE}`;

test('one or two separated bentos pass', () => {
  assert.deepEqual(placementProblems(`<Main>${grid('B1')}</Main>`, 'one.tsx'), []);
  assert.deepEqual(placementProblems(`<Main>${grid('B1')}<ProductRail />${grid('B2')}</Main>`, 'two.tsx'), []);
});

test('a third bento in one file is flagged', () => {
  const source = `<Main>${grid('B1')}<Rail />${grid('B2')}<Rail />${grid('B3')}</Main>`;
  assert.deepEqual(placementProblems(source, 'three.tsx'), ['three.tsx renders 3 BentoGrid elements; a route may have at most two']);
});

test('adjacent bentos are flagged across whitespace and JSX comments', () => {
  const selfClosing = `<Main>\n  ${grid('B1')}\n  {/* the editorial pair */}\n  {/* second note */}\n  ${grid('B2')}\n</Main>`;
  assert.deepEqual(placementProblems(selfClosing, 'adjacent.tsx'), [
    'adjacent.tsx:5 BentoGrid follows another BentoGrid with nothing between them; separate them with other content',
  ]);
  const paired = `<Main>${grid('B1', 'pair')}   ${grid('B2', 'pair')}</Main>`;
  assert.equal(placementProblems(paired, 'paired.tsx').length, 1);
});

test('a `>` inside an attribute expression does not end the tag early', () => {
  // grid() puts `(m) => m.span.cols > 4` inside the modules prop.
  const source = `<Main>${grid('B1')}<Rail />${grid('B2')}</Main>`;
  assert.deepEqual(placementProblems(source, 'arrow.tsx'), []);
});

test('similarly named components are not counted', () => {
  const source = `${TAG}Item />${TAG}Item />${TAG}.Module />${grid('B1')}`;
  assert.deepEqual(placementProblems(source, 'names.tsx'), []);
});

test('screens and routes in the repo follow the placement rule', () => {
  const problems = roots.flatMap((root) => sources(root)).flatMap((file) => placementProblems(readFileSync(file, 'utf8'), relative(repo, file)));
  assert.deepEqual(problems, [], problems.join('\n'));
});

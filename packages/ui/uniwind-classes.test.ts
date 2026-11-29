import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// Uniwind's functions processor rejects a calc() that mixes % with another unit
// ("Invalid calc, you can't mix % with other units") and drops the class on
// native. Tailwind on web accepts it, so the break only shows in a Metro build.
// Two-across rows use `grow basis-[40%]` instead: with flex-grow, two items per
// row split the leftover space evenly and land on (width - gap) / 2.

const repo = join(dirname(fileURLToPath(import.meta.url)), '../..');
const roots = ['packages', 'apps'].map((dir) => join(repo, dir));
const skip = new Set(['node_modules', '.next', 'dist', 'build', 'storybook-static', '.expo', 'android', 'ios', 'vendor', 'public']);

function sources(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) sources(path, out);
    else if (/\.(tsx?|jsx?)$/.test(entry.name) && !entry.name.endsWith('.test.ts')) out.push(path);
  }
  return out;
}

/** An arbitrary-value class whose calc() holds a percentage and a non-% length. */
const MIXED_CALC = /\[calc\((?=[^\]]*\d%)(?=[^\]]*\d(?:px|rem|em|vw|vh|svh|dvh|pt)\b)[^\]]*\)\]/g;

// Fixtures are assembled at runtime: Uniwind scans source text for class
// candidates, so a literal bad class here would raise the error it guards.
const cls = (prefix: string, body: string) => `${prefix}[calc(${body})]`;

test('the pattern catches the forms the Android build rejected', () => {
  for (const bad of [cls('md:w-', '50%-0.5rem'), cls('w-', '50%-1rem'), cls('md:w-', '50%-12px')]) {
    assert.match(bad, new RegExp(MIXED_CALC.source));
  }
  for (const ok of [cls('w-', '100%-50%'), cls('h-', '100svh-4rem'), 'grow basis-[40%]']) {
    assert.doesNotMatch(ok, new RegExp(MIXED_CALC.source));
  }
});

test('no class mixes % with another unit inside calc()', () => {
  const hits: string[] = [];
  for (const root of roots) {
    for (const file of sources(root)) {
      const lines = readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, i) => {
        for (const match of line.matchAll(MIXED_CALC)) hits.push(`${relative(repo, file)}:${i + 1} ${match[0]}`);
      });
    }
  }
  assert.deepEqual(hits, [], `Uniwind drops these classes on native:\n${hits.join('\n')}`);
});

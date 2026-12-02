import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { semantic } from '../../theme/tokens.ts';

const dir = dirname(fileURLToPath(import.meta.url));
const repo = join(dir, '../../..');
const NAMES = ['divider', 'empty', 'not-found', 'sign-in', 'studio-plus'];
const build = JSON.parse(readFileSync(join(dir, 'build.json'), 'utf8')) as {
  role: 'structure';
  tokens: string;
  masters: Record<string, string>;
};
const sha = (s: string | Buffer) => createHash('sha256').update(s).digest('hex');

test('every motif has a colour-free master and a PNG per scheme', () => {
  const files = readdirSync(dir).filter((f) => f.startsWith('plainsawn-')).sort();
  const expected = NAMES.flatMap((n) => [`plainsawn-${n}-dark.png`, `plainsawn-${n}-light.png`, `plainsawn-${n}.svg`]).sort();
  assert.deepEqual(files, expected);
  for (const n of NAMES) {
    const svg = readFileSync(join(dir, `plainsawn-${n}.svg`), 'utf8');
    assert.match(svg, /stroke="currentColor"/, n);
    assert.doesNotMatch(svg, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i, `${n}: a master carries no colour value`);
    // decision 2's radius gate: no rounded rect corners in shipped SVG
    assert.doesNotMatch(svg, /<rect\b/, n);
  }
});

test('the PNGs were painted from the current masters and the current tokens', () => {
  const tokens = sha(`${build.role}:${semantic[build.role].light}:${semantic[build.role].dark}`);
  assert.equal(build.tokens, tokens, 'tokens changed: run node tooling/build-motif.mjs');
  for (const n of NAMES) {
    const master = sha(readFileSync(join(dir, `plainsawn-${n}.svg`)));
    for (const scheme of ['light', 'dark']) {
      assert.equal(build.masters[`plainsawn-${n}-${scheme}.png`], master, `${n} ${scheme}: run node tooling/build-motif.mjs`);
    }
  }
});

test('every motif file has a row in docs/SOURCE_PROVENANCE.md (law 10)', () => {
  const provenance = readFileSync(join(repo, 'docs/SOURCE_PROVENANCE.md'), 'utf8');
  const missing = readdirSync(dir).filter((f) => f.startsWith('plainsawn-') && !provenance.includes(`\`motif/${f}\``));
  assert.deepEqual(missing, []);
});

test('no p5 runtime in any package manifest', () => {
  const manifests = ['package.json', ...['apps', 'packages'].flatMap((root) =>
    readdirSync(join(repo, root)).map((p) => join(root, p, 'package.json')),
  )];
  for (const m of manifests) {
    let text: string;
    try {
      text = readFileSync(join(repo, m), 'utf8');
    } catch {
      continue;
    }
    assert.doesNotMatch(text, /"p5(?:\.js)?"\s*:/, m);
  }
});

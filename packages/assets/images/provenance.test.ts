import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const assets = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(assets, '../..');
const provenance = readFileSync(join(repo, 'docs/SOURCE_PROVENANCE.md'), 'utf8');

const SKIP = new Set(['node_modules', '.next', 'dist', 'build', 'storybook-static', '.expo', 'android', 'ios', 'public', '.turbo']);

function files(dir: string, ext: RegExp): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (SKIP.has(name)) return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path, ext) : ext.test(name) ? [path] : [];
  });
}

test('every image in packages/assets has a row in docs/SOURCE_PROVENANCE.md (law 10)', () => {
  const images = [...files(join(assets, 'images'), /\.webp$/), ...files(join(assets, 'seed/media'), /\.jpe?g$/)];
  assert.ok(images.length >= 100, `expected the starter set and seed originals, found ${images.length}`);
  const unlogged = images
    .map((path) => relative(assets, path).replace(/^seed\/media\//, ''))
    .filter((path) => !provenance.includes(`\`${path}\``));
  assert.deepEqual(unlogged, []);
});

test('no "Check" image from the pack log ships', () => {
  const held = ['arbor-extending-table-packshot', 'atlas-task-chair-packshot', 'brim-bar-stool-lifestyle', 'dune-sofa-lifestyle', 'grove-round-table-lifestyle', 'sable-wardrobe-lifestyle'];
  const shipped = files(join(assets, 'seed/media'), /\.jpe?g$/).map((p) => p.split('/').pop()?.replace('.jpg', ''));
  assert.deepEqual(held.filter((name) => shipped.includes(name)), []);
});

test('both manifests list the same images, and every import resolves to a file', () => {
  const keys = (file: string) => [...readFileSync(join(assets, 'images', file), 'utf8').matchAll(/^ {2}'([a-z-]+\/[a-z0-9-]+)':/gm)].map((m) => m[1]);
  assert.deepEqual(keys('manifest.native.ts'), keys('manifest.ts'));
  assert.equal(keys('manifest.ts').length, 25);
  for (const file of ['manifest.ts', 'manifest.native.ts']) {
    for (const [, path = ''] of readFileSync(join(assets, 'images', file), 'utf8').matchAll(/from '\.\/([^']+\.webp)'/g)) {
      assert.ok(statSync(join(assets, 'images', path)).isFile(), `${file} imports missing ${path}`);
    }
  }
});

test('seed originals are never imported by app code, so no bundle carries them', () => {
  const sources = ['packages', 'apps'].flatMap((dir) =>
    files(join(repo, dir), /\.(tsx?|jsx?|mjs)$/).filter((p) => !p.endsWith('.test.ts')),
  );
  const importsSeed = /(?:from\s+|import\s*\(\s*|require\s*\(\s*)['"][^'"]*seed\/media/;
  const offenders = sources.filter((p) => importsSeed.test(readFileSync(p, 'utf8')));
  assert.deepEqual(offenders.map((p) => relative(repo, p)), []);
});

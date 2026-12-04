// Every web route that belongs to an optional business module calls
// requireBusinessModule for that module in a layout on its path, so a
// business with the module off answers 404 there, not only a hidden link.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { NAV_REGISTRY } from '@acme/app/navigation/registry';

const shell = join(dirname(fileURLToPath(import.meta.url)), '../app/(shell)');

function guards(path: string): string[] {
  const found: string[] = [];
  const segments = path.split('/').filter(Boolean);
  for (let depth = segments.length; depth >= 0; depth -= 1) {
    const layout = join(shell, ...segments.slice(0, depth), 'layout.tsx');
    if (!existsSync(layout)) continue;
    for (const match of readFileSync(layout, 'utf8').matchAll(/requireBusinessModule\('([a-z-]+)'\)/g)) found.push(match[1] ?? '');
  }
  return found;
}

test('each module route on web is guarded by its own module', () => {
  const gated = NAV_REGISTRY.filter((entry) => entry.status === 'live' && (entry.apps as readonly string[]).includes('web') && 'module' in entry);
  assert.ok(gated.length >= 10);
  for (const entry of gated) {
    assert.ok(existsSync(join(shell, ...entry.path.split('/').filter(Boolean), 'page.tsx')), `${entry.path} has a page`);
    assert.ok(guards(entry.path).includes((entry as { module: string }).module), `${entry.path} calls requireBusinessModule('${(entry as { module: string }).module}')`);
  }
});

test('core commerce routes carry no module guard', () => {
  for (const path of ['/home', '/shop', '/bag', '/checkout', '/orders', '/account', '/products/[slug]']) assert.deepEqual(guards(path), [], path);
});

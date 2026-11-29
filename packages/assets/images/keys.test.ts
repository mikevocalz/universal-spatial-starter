import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { IMAGE_KEYS } from './keys.ts';

const here = dirname(fileURLToPath(import.meta.url));
const keysIn = (file: string) => [...readFileSync(join(here, file), 'utf8').matchAll(/^  '([^']+)': \{ src:/gm)].map((m) => m[1]);

test('IMAGE_KEYS lists exactly the keys of both generated manifests, in order', () => {
  assert.deepEqual(keysIn('manifest.ts'), [...IMAGE_KEYS]);
  assert.deepEqual(keysIn('manifest.native.ts'), [...IMAGE_KEYS]);
});

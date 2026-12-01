import assert from 'node:assert/strict';
import { it } from 'node:test';
import { STORE_PATH } from './index.ts';

it('a block link must be a store path, never a protocol-relative URL', () => {
  for (const path of ['/', '/showroom', '/products/arc-sofa', '/products/arc-sofa?material=sage-wool', '/collections/soft-forms']) assert.ok(STORE_PATH.test(path), path);
  for (const path of ['//evil.example', '///x', '/\\evil.example', 'https://evil.example', 'showroom', '/Products', '/x?next=//evil.example', '/x?a=b?c', '/x?=b']) assert.equal(STORE_PATH.test(path), false, path);
});

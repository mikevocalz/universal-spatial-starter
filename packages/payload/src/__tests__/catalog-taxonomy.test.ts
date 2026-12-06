import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Access } from 'payload';

import { CatalogTaxonomy } from '../collections/CatalogTaxonomy.ts';

const role = (user: unknown) => ({ req: { user } }) as Parameters<Access>[0];

test('the derived catalog taxonomy is not available to guests or customers', async () => {
  assert.equal(await CatalogTaxonomy.access?.read?.(role(undefined)), false);
  assert.equal(await CatalogTaxonomy.access?.read?.(role({ collection: 'users', role: 'customer', id: 1 })), false);
  assert.equal(await CatalogTaxonomy.access?.read?.(role({ collection: 'users', role: 'merchandiser', id: 2 })), true);
});

test('only the service collection can write the derived catalog taxonomy', async () => {
  for (const op of ['create', 'update', 'delete'] as const) {
    assert.equal(await CatalogTaxonomy.access?.[op]?.(role({ collection: 'users', role: 'admin', id: 1 })), false);
    assert.equal(await CatalogTaxonomy.access?.[op]?.(role({ collection: 'service-accounts', id: 1 })), true);
  }
});

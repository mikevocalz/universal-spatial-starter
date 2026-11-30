import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { isStarterCatalogPhoto, starterCatalogPhotos } from './starter-catalog-photos.ts';

test('the starter photo fallback points to the documented piece and files', () => {
  const gallery = starterCatalogPhotos('basalt-fire-table', 'Basalt Fire Table');
  assert.ok(gallery.length);
  for (const image of gallery) {
    assert.equal(image.kind, 'remote');
    if (image.kind !== 'remote') continue;
    const filename = image.url.split('/').at(-1)!;
    assert.ok(isStarterCatalogPhoto(filename));
    assert.ok(existsSync(new URL(`../../assets/seed/media/products/${filename}`, import.meta.url)));
  }
});

test('merchant products and paths outside the approved pack do not get substitute art', () => {
  assert.deepEqual(starterCatalogPhotos('not-a-starter-product', 'Another product'), []);
  assert.deepEqual(starterCatalogPhotos('../arc-sofa', 'Arc'), []);
  assert.equal(isStarterCatalogPhoto('../arc-sofa-packshot.jpg'), false);
});

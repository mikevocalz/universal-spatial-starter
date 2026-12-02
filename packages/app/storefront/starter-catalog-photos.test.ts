import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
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

test('each starter photo carries the pixel size of its file', () => {
  const gallery = starterCatalogPhotos('arc-sofa', 'Arc Modular Sofa');
  assert.equal(gallery.length, 2);
  for (const image of gallery) {
    assert.equal(image.kind, 'remote');
    if (image.kind !== 'remote') continue;
    const bytes = readFileSync(new URL(`../../assets/seed/media/products/${image.url.split('/').at(-1)!}`, import.meta.url));
    // JPEG SOF0/SOF2 marker: height then width, big-endian, five bytes after the marker.
    const sof = bytes.findIndex((b, i) => b === 0xff && (bytes[i + 1] === 0xc0 || bytes[i + 1] === 0xc2));
    assert.ok(sof > 0);
    assert.deepEqual([image.width, image.height], [bytes.readUInt16BE(sof + 7), bytes.readUInt16BE(sof + 5)]);
  }
});

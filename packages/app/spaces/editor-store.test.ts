import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEditorStore, editor } from './editor-store.ts';
import type { PlaceableProduct } from './placeable.ts';
import { emptyProject, overlapping } from './room.ts';

test('the room editor starts with the first standard finish', () => {
  const store = createEditorStore(emptyProject('Studio fixture'));
  const product: PlaceableProduct = {
    id: 'fixture-chair',
    title: 'Chair',
    handle: 'chair',
    collection: 'Living',
    footprint: { widthMm: 600, depthMm: 650 },
    materials: [
      { key: 'velvet', name: 'Velvet', premium: true },
      { key: 'oat', name: 'Oat linen', premium: false },
      { key: 'wool', name: 'Wool', premium: false },
    ],
  };
  assert.equal(editor.add(store, product), true);
  assert.equal(store.getState().project.placements[0]?.materialKey, 'oat');
  assert.equal(store.getState().selected, store.getState().project.placements[0]?.key);
  assert.equal(editor.add(store, { ...product, materials: product.materials.filter(({ premium }) => premium) }), true);
  assert.equal(store.getState().project.placements[1]?.materialKey, 'velvet');
  assert.equal(overlapping(store.getState().project.placements).size, 0, 'new pieces use free floor space when it is available');
});

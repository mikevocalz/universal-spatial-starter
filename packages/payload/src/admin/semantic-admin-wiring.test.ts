import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Materials } from '../collections/Materials.ts';
import { Products } from '../collections/Products.ts';
import { ShowroomRooms } from '../collections/ShowroomRooms.ts';

const checkbox = './admin/SemanticCheckboxField.tsx#SemanticCheckboxField';

test('Products opts into the shared table without removing model import', () => {
  assert.equal(Products.admin?.components?.views?.list?.Component, './admin/SemanticCollectionList.tsx#SemanticCollectionList');
  assert.ok(Products.admin?.components?.beforeList?.includes('./admin/ProductModelImport.tsx#ProductModelImport'));
  assert.deepEqual(Products.admin?.defaultColumns, ['title', 'category', 'collection', '_status', 'updatedAt']);
});

test('showroom and material premium flags retain their schema and mount the semantic checkbox', () => {
  for (const collection of [Materials, ShowroomRooms]) {
    const field = collection.fields.find(field => 'name' in field && field.name === 'premium');
    assert.ok(field?.type === 'checkbox');
    assert.equal(field.defaultValue, false);
    assert.equal(field.admin?.position, 'sidebar');
    assert.equal(field.admin?.components?.Field, checkbox);
    assert.ok(field.admin?.description);
  }
  const importMap = readFileSync(new URL('../../../../apps/admin-vite/src/routes/_payload/importMap.js', import.meta.url), 'utf-8');
  assert.ok(importMap.includes(JSON.stringify(checkbox) + ': SemanticCheckboxField,'));
});

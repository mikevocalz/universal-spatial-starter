import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Materials } from '../collections/Materials.ts';
import { Entitlements } from '../collections/Entitlements.ts';
import { MembershipPlans } from '../collections/MembershipPlans.ts';
import { Products } from '../collections/Products.ts';
import { ShowroomRooms } from '../collections/ShowroomRooms.ts';
import { SpatialModels } from '../collections/SpatialModels.ts';
import { CatalogTaxonomy } from '../collections/CatalogTaxonomy.ts';
import { ConsultationSlots } from '../collections/ConsultationSlots.ts';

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

test('showroom order still uses the existing scalar number schema and shared input', () => {
  const adapter = './admin/SemanticNumberField.tsx#SemanticNumberField';
  const field = ShowroomRooms.fields.find(field => 'name' in field && field.name === 'order');
  assert.ok(field?.type === 'number');
  assert.equal(field.defaultValue, 0);
  assert.equal(field.required, undefined);
  assert.equal(field.hasMany, undefined);
  assert.equal(field.min, undefined);
  assert.equal(field.max, undefined);
  assert.equal(field.admin?.step, undefined);
  assert.equal(field.admin?.position, 'sidebar');
  assert.equal(field.admin?.description, 'Lower numbers show first in the Showroom.');
  assert.equal(field.admin?.components?.Field, adapter);
  const importMap = readFileSync(new URL('../../../../apps/admin-vite/src/routes/_payload/importMap.js', import.meta.url), 'utf-8');
  assert.ok(importMap.includes(JSON.stringify(adapter) + ': SemanticNumberField,'));
});

test('staff collections use the shared table without losing their calendar or model upload manager', () => {
  const component = './admin/SemanticCollectionList.tsx#SemanticCollectionList';
  for (const collection of [Materials, ShowroomRooms, SpatialModels, CatalogTaxonomy, ConsultationSlots]) {
    assert.equal(collection.admin?.components?.views?.list?.Component, component, collection.slug);
    assert.ok(collection.admin?.defaultColumns?.includes(collection.admin.useAsTitle!), collection.slug);
    assert.equal(typeof collection.access?.create, 'function', collection.slug);
  }
  assert.deepEqual(SpatialModels.admin?.components?.beforeList, ['./admin/SpatialModelUploadManager.tsx#SpatialModelUploadManager']);
  assert.deepEqual(ConsultationSlots.admin?.components?.beforeList, ['./admin/ConsultationCalendar.tsx#ConsultationCalendar']);
});

test('billing flags keep their defaults, indexing and presence rules on the shared checkbox', () => {
  for (const [collection, defaultValue, required, indexed] of [
    [MembershipPlans, true, undefined, true],
    [Entitlements, false, true, undefined],
  ] as const) {
    const field = collection.fields.find(field => 'name' in field && field.name === 'active');
    assert.ok(field?.type === 'checkbox');
    assert.equal(field.defaultValue, defaultValue);
    assert.equal(field.required, required);
    assert.equal(field.index, indexed);
    assert.equal(field.admin?.components?.Field, checkbox);
  }
});

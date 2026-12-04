import assert from 'node:assert/strict';
import { test } from 'node:test';
import { expectedCatalog, validateManifest, flags } from './manifest.mjs';
const expected = expectedCatalog();
const row = { kind:'product',handle:'arc-sofa',material:'sage-wool',sku:'arc-sofa-sage-wool',file:'products/arc-sofa/sage-wool.jpg',sha256:'a'.repeat(64),width:1254,height:1254,review:'generated-preview' };
const doc = assets => ({version:1,catalog:'atelier',assets});
test('seed covers the 51-product 129-SKU demo and samples separately', () => {
  assert.equal(expected.size,129);
  assert.equal([...expected.values()].filter(x=>x.kind==='product').length,119);
  assert.equal([...expected.values()].filter(x=>x.kind==='swatch').length,10);
});
test('manifest validates exact SKU, handle, kind and material, rejects substitutions and traversal', () => {
  assert.equal(validateManifest(doc([row]),expected)[0].priceCents,349500);
  for(const bad of [{...row,handle:'mesa-coffee-table'},{...row,material:'walnut'},{...row,file:'../secrets.jpg'},{...row,sku:'sample-sage-wool'},{...row,kind:'swatch'},{...row,sha256:'x'}]) assert.throws(()=>validateManifest(doc([bad]),expected));
  assert.throws(()=>validateManifest(doc([row,row]),expected));
});
test('default is dry-run and writes require review', () => {
  assert.equal(flags(['manifest.json']).apply,false);
  assert.throws(()=>flags(['manifest.json','--apply']));
  assert.equal(flags(['manifest.json','--apply','--reviewed']).apply,true);
});

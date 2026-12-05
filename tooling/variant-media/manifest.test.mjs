import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { expectedCatalog, validateManifest, validateBlockedAssets, flags, readPack, publicationBatches, selectPublicationBatch, validateCdnBatch } from './manifest.mjs';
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
  assert.throws(()=>flags(['manifest.json','--apply','--reviewed']));
  assert.equal(flags(['manifest.json','--batch=1','--apply','--reviewed']).apply,true);
  assert.equal(flags(['manifest.json','--batch=1']).batch,1);
  for(const args of [['--batch=0'],['--batch=1','--batch=2'],['--batch=9007199254740992'],['--batch=1','--apply']]) assert.throws(()=>flags(['manifest.json',...args]));
});

test('committed demo preview assets match their SHA-256 manifest', () => {
  const pack = readPack(fileURLToPath(new URL('../../packages/assets/seed/variant-media/manifest.json', import.meta.url)));
  assert.equal(pack.expected, expected.size);
  assert.equal(pack.assets.length + pack.missing.length, expected.size);
  assert.ok(pack.assets.length >= 20);
  assert.equal(pack.assets.filter(asset => asset.kind === 'swatch').length, 10);
});

test('only the documented default material can reuse its own original catalog packshot', () => {
  const source = {kind:'product',handle:'form-lounge-chair',material:'cognac-leather',sku:'form-lounge-chair-cognac-leather',file:'products/form-lounge-chair/cognac-leather.jpg',sha256:'a'.repeat(64),width:1024,height:1280,review:'source-preview',sourceFile:'media/products/form-lounge-chair-packshot.jpg'};
  assert.equal(validateManifest(doc([source]),expected)[0].review,'source-preview');
  assert.throws(()=>validateManifest(doc([{...source,sourceFile:'media/products/arc-sofa-packshot.jpg'}]),expected));
  assert.throws(()=>validateManifest(doc([{...source,sku:'form-lounge-chair-espresso-leather',material:'espresso-leather',file:'products/form-lounge-chair/espresso-leather.jpg'}]),expected));
  assert.throws(()=>validateManifest(doc([{...source,review:'generated-preview'}]),expected));
});

test('only explicitly verified lifestyle originals can represent their default finish', () => {
  for (const [handle,material,alternate] of [['arbor-extending-table','walnut','natural-oak'],['atlas-task-chair','cognac-leather','espresso-leather']]) {
    const source = {kind:'product',handle,material,sku:handle+'-'+material,file:'products/'+handle+'/'+material+'.jpg',sha256:'a'.repeat(64),width:1024,height:1024,review:'source-preview',sourceFile:'media/products/'+handle+'-lifestyle.jpg'};
    assert.equal(validateManifest(doc([source]),expected)[0].sourceFile,source.sourceFile);
    assert.throws(()=>validateManifest(doc([{...source,sourceFile:'media/products/'+handle+'-packshot.jpg'}]),expected));
    assert.throws(()=>validateManifest(doc([{...source,material:alternate,sku:handle+'-'+alternate,file:'products/'+handle+'/'+alternate+'.jpg'}]),expected));
    assert.throws(()=>validateManifest(doc([{...source,sourceFile:'media/products/form-lounge-chair-lifestyle.jpg'}]),expected));
  }
});


test('only the three documented same-assembly material SKUs may reuse their own original lifestyle photograph', () => {
  for (const [handle,material,other] of [
    ['tide-bench','cognac-leather','natural-oak'],
    ['cairn-nightstand','walnut','natural-oak'],
    ['linea-writing-desk','cognac-leather','walnut']
  ]) {
    const source = {kind:'product',handle,material,sku:handle+'-'+material,file:'products/'+handle+'/'+material+'.jpg',sha256:'a'.repeat(64),width:1024,height:1024,review:'source-preview',sourceFile:'media/products/'+handle+'-lifestyle.jpg'};
    assert.equal(validateManifest(doc([source]),expected)[0].sourceFile,source.sourceFile);
    assert.throws(()=>validateManifest(doc([{...source,sourceFile:'media/products/'+handle+'-packshot.jpg'}]),expected));
    assert.throws(()=>validateManifest(doc([{...source,material:other,sku:handle+'-'+other,file:'products/'+handle+'/'+other+'.jpg'}]),expected));
    assert.throws(()=>validateManifest(doc([{...source,sourceFile:'media/products/arc-sofa-lifestyle.jpg'}]),expected));
  }
});


test('material-conflict originals are staged, byte-verified and never publishable', () => {
  const pack = readPack(fileURLToPath(new URL('../../packages/assets/seed/variant-media/manifest.json', import.meta.url)));
  assert.equal(pack.assets.length,126);
  assert.equal(pack.blocked.length,3);
  assert.equal(pack.assets.length + pack.blocked.length, pack.expected);
  assert.deepEqual(pack.unpictured, []);
  const expectedConflicts = [
    ['orb-pendant','ivory-boucle','opal-glass'],
    ['kiln-wall-sconce','travertine','unglazed-ceramic'],
    ['trio-chandelier','ivory-boucle','opal-glass'],
  ];
  assert.deepEqual(new Set(pack.missing), new Set(expectedConflicts.map(([h,m])=>h+'-'+m)));
  for (const [handle,material,depictedMaterial] of expectedConflicts) {
    const sku = handle+'-'+material;
    const held = {kind:'product',handle,material,sku,file:'blocked/products/'+handle+'/'+material+'.jpg',sha256:'a'.repeat(64),width:1024,height:1280,review:'material-conflict',sourceFile:'media/products/'+handle+'-packshot.jpg',depictedMaterial};
    assert.equal(validateBlockedAssets({...doc([row]),blockedAssets:[held]},expected)[0].depictedMaterial,depictedMaterial);
    assert.throws(()=>validateManifest(doc([{...held,file:'products/'+handle+'/'+material+'.jpg',review:'source-preview'}]),expected));
    assert.throws(()=>validateManifest(doc([{...held,file:'products/'+handle+'/'+material+'.jpg',sourceFile:undefined,review:'generated-preview'}]),expected));
    assert.throws(()=>validateBlockedAssets({...doc([row]),blockedAssets:[{...held,depictedMaterial:material}]},expected));
    assert.throws(()=>validateBlockedAssets({...doc([row]),blockedAssets:[{...held,sourceFile:'media/products/arc-sofa-packshot.jpg'}]},expected));
    assert.throws(()=>validateBlockedAssets({...doc([row]),blockedAssets:[{...held,file:'../escape.jpg'}]},expected));
    assert.throws(()=>validateBlockedAssets({...doc([row]),blockedAssets:[held,held]},expected));
    assert.equal(pack.assets.some(x=>x.sku===sku),false);
    assert.equal(pack.blocked.find(x=>x.sku===sku).bytes,undefined);
  }
});


test('all 126 eligible assets are partitioned deterministically into bounded batches without holds',()=>{
  const pack=readPack(fileURLToPath(new URL('../../packages/assets/seed/variant-media/manifest.json', import.meta.url)));
  const batches=publicationBatches(pack.assets);
  assert.equal(batches.length,13);
  assert.equal(batches[12].count,6);
  assert.deepEqual(batches.map(x=>x.digest),publicationBatches([...pack.assets].reverse()).map(x=>x.digest));
  const all=batches.flatMap(x=>x.assets.map(y=>y.sku));
  assert.equal(new Set(all).size,126);
  assert.ok(batches.every(x=>x.count<=10&&x.count>0));
  assert.ok(pack.blocked.every(x=>!all.includes(x.sku)));
  const {assets,batch}=selectPublicationBatch(pack,1);
  assert.equal(assets.length,10);
  assert.equal(validateCdnBatch({assets,batch}).digest,batch.digest);
  assert.throws(()=>validateCdnBatch({assets:[...assets].reverse(),batch}));
  assert.throws(()=>validateCdnBatch({assets:assets.slice(1),batch}));
  assert.throws(()=>selectPublicationBatch(pack,14));
});

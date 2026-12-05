// Operator-only importer; run from the existing Payload deployment with its
// own database and Bunny credentials. No public endpoint or new token store.
import { Buffer } from 'node:buffer';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { getPayload } from 'payload';
import config from '../payload.config.ts';
import { bunnyStorageConfigured } from '../storage/bunnyMedia.ts';
import { readDeploymentMarker } from '../business/claim.ts';
import { postgresMarkerStore } from '../business/marker-postgres.ts';
import { flags, label, readPack, sha, selectPublicationBatch } from '../../../../tooling/variant-media/manifest.mjs';

const { manifestPath, apply, batch } = flags();
const pack = readPack(manifestPath);
const selected=selectPublicationBatch(pack,batch);
console.log(JSON.stringify({expected:pack.expected, ready:selected.assets.length, missing:pack.missing, blocked:pack.blocked.map(x=>({sku:x.sku,depictedMaterial:x.depictedMaterial})), unpictured:pack.unpictured, batch:selected.batch,batches:selected.batches, providerPreflight:apply?'required':'not-run',apply},null,2));
if (!apply) process.exit(0);
if (process.env.BUSINESS_SLUG !== 'atelier' || !bunnyStorageConfigured()) throw Error('Explicit atelier deployment and configured Bunny Storage are required.');
const cdn = new URL(process.env.BUNNY_CDN_URL);
if (cdn.protocol !== 'https:') throw Error('Bunny CDN must use HTTPS.');
const payload = await getPayload({config});
try {
  const marker = await readDeploymentMarker(postgresMarkerStore(payload.db));
  if (marker?.slug !== 'atelier' || marker.industry !== 'furniture') throw Error('Wrong business database.');
  // Preflight all furniture products before any upload. Samples may be a
  // Medusa-only product; their URLs still go to the Medusa image linker.
  const docs = new Map();
  for(const handle of new Set(selected.assets.map(x=>x.handle))) {
    const found=await payload.find({collection:'products',where:{handle:{equals:handle}},limit:2,depth:0,draft:true,overrideAccess:true});
    if(found.docs.length>1) throw Error('Duplicate product handle: '+handle);
    const doc=found.docs[0];
    if(!doc && handle!=='material-samples') throw Error('Seed/sync product before attaching media: '+handle);
    if(doc && doc._status==='published') {
      const published=await payload.findByID({collection:'products',id:doc.id,depth:0,draft:false,overrideAccess:true});
      if(published.updatedAt!==doc.updatedAt) throw Error('Unreviewed draft exists: '+handle);
    }
    docs.set(handle,doc);
  }
  const resolved=[];
  for(const entry of selected.assets) {
    const filename='atelier-'+entry.sku+'-'+entry.sha256.slice(0,16)+'.jpg';
    const found=await payload.find({collection:'media',where:{filename:{equals:filename}},limit:2,depth:0,overrideAccess:true});
    if(found.docs.length>1) throw Error('Duplicate media record: '+entry.sku);
    const doc=found.docs[0]??await payload.create({collection:'media',data:{alt:entry.title+' — '+label(entry.material)+(entry.review === 'source-preview' ? ' (original catalog preview)' : ' (generated demo preview)')},file:{data:entry.bytes,name:filename,size:entry.bytes.length,mimetype:'image/jpeg'},overrideAccess:true});
    const media=await payload.findByID({collection:'media',id:doc.id,depth:0,overrideAccess:true});
    const url=new URL(media.bunnyUrl??media.url);
    if(url.origin!==cdn.origin || url.protocol!=='https:') throw Error('Bunny URL not verified: '+entry.sku);
    const response=await fetch(url,{method:'GET',redirect:'error',signal:AbortSignal.timeout(30000)});
    if(!response.ok || !response.headers.get('content-type')?.startsWith('image/')) throw Error('Bunny object not accessible: '+entry.sku);
    const cdnBytes=Buffer.from(await response.arrayBuffer());
    if(cdnBytes.length!==entry.bytes.length||sha(cdnBytes)!==entry.sha256) throw Error('Bunny bytes differ from the reviewed JPEG: '+entry.sku);
    resolved.push({sku:entry.sku,handle:entry.handle,material:entry.material,kind:entry.kind,sha256:entry.sha256,url:url.href,mediaId:media.id});
  }
  for(const [handle,doc] of docs) {
    if(!doc) continue;
    const current=await payload.findByID({collection:'products',id:doc.id,depth:0,draft:true,overrideAccess:true});
    if(current.updatedAt!==doc.updatedAt) throw Error('Product edited during media import: '+handle);
    const gallery=[...(current.gallery??[])];
    for(const entry of resolved.filter(x=>x.handle===handle)) {
      if(!gallery.some(row=>String(typeof row.image==='object'?row.image?.id:row.image)===String(entry.mediaId)&&row.materialKey===entry.material)) gallery.push({image:entry.mediaId,materialKey:entry.material});
    }
    // Existing drafts remain drafts. No price, SKU, option, stock, or
    // seamless 3D material tile is changed by a photographed swatch.
    const published=current._status==='published';
    if(gallery.length!==(current.gallery??[]).length) await payload.update({collection:'products',id:current.id,draft:!published,data:{gallery},overrideAccess:true});
    const checked=await payload.findByID({collection:'products',id:current.id,depth:0,draft:!published,overrideAccess:true});
    for(const entry of resolved.filter(x=>x.handle===handle)) if(!(checked.gallery??[]).some(row=>String(typeof row.image==='object'?row.image?.id:row.image)===String(entry.mediaId)&&row.materialKey===entry.material)) throw Error('Payload variant gallery did not verify: '+entry.sku);
  }
  const output=join(dirname(manifestPath),'cdn-manifest-batch-'+selected.batch.index+'.json');
  writeFileSync(output,JSON.stringify({version:1,catalog:'atelier',batch:selected.batch,assets:resolved},null,2)+'\n',{mode:0o600});
  console.log('Verified '+resolved.length+' Bunny objects; wrote '+output);
} finally {
  await payload.destroy();
}

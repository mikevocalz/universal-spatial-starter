// Run after the Payload/Bunny importer. The CDN manifest contains approved
// URLs; use native Medusa variant-image associations, never recreate variants.
import { readFileSync } from 'node:fs';
import { expectedCatalog, validateCdnBatch } from './manifest.mjs';
const [path,...args]=process.argv.slice(2);
const apply=args.includes('--apply');
if(!path || args.some(x=>!['--apply','--reviewed'].includes(x)) || (apply&&!args.includes('--reviewed'))) throw Error('Usage: node tooling/variant-media/link-medusa.mjs cdn-manifest.json [--apply --reviewed]');
const source=JSON.parse(readFileSync(path,'utf8'));
const expected=expectedCatalog();
const batch=validateCdnBatch(source);
const base=new URL(process.env.MEDUSA_MEDIA_BASE_URL);
const cdn=new URL(process.env.MEDUSA_MEDIA_CDN_ORIGIN);
const token=process.env.MEDUSA_MEDIA_ADMIN_TOKEN;
if(!token || !['https:','http:'].includes(base.protocol) || (base.protocol==='http:' && !['localhost','127.0.0.1'].includes(base.hostname)) || base.username || base.password || cdn.protocol!=='https:' || process.env.BUSINESS_SLUG!=='atelier') throw Error('Explicit ATELIER admin and CDN settings are required.');
if(source.version!==1||source.catalog!=='atelier'||!Array.isArray(source.assets)) throw Error('Invalid CDN manifest.');
const seen=new Set();
const assets=source.assets.map(row=>{
  const entry=expected.get(row.sku);
  const url=new URL(row.url);
  if(!entry||entry.materialConflict||seen.has(row.sku)||entry.handle!==row.handle||entry.material!==row.material||entry.kind!==row.kind||url.origin!==cdn.origin||url.username||url.password||url.search||url.hash||!url.pathname.endsWith('.jpg')||typeof row.sha256!=='string'||!/^[a-f0-9]{64}$/.test(row.sha256)||!url.pathname.includes(row.sha256.slice(0,16))) throw Error('Invalid CDN mapping.');
  seen.add(row.sku);
  return {...entry,url:url.href};
});
async function call(path,method='GET',body) {
  const response=await fetch(new URL(path,base),{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},redirect:'error',signal:AbortSignal.timeout(30000),...(body===undefined?{}:{body:JSON.stringify(body)})});
  if(!response.ok) throw Error('Medusa refused '+method+' '+path.split('?')[0]+' ('+response.status+')');
  return response.json();
}
const groups=new Map();
for(const entry of assets) {
  if(!groups.has(entry.handle)) groups.set(entry.handle,[]);
  groups.get(entry.handle).push(entry);
}
const fields='id,handle,*images,*variants,*variants.images';
async function find(handle) {
  const query=new URLSearchParams({handle,limit:'2',fields});
  const result=await call('/admin/products?'+query);
  if(result.products?.length!==1||result.products[0].handle!==handle) throw Error('Missing/duplicate Medusa product '+handle);
  return result.products[0];
}
const plan=[];
for(const [handle,rows] of groups) {
  const product=await find(handle);
  for(const row of rows) if(product.variants?.filter(v=>v.sku===row.sku).length!==1) throw Error('Missing/duplicate Medusa SKU '+row.sku);
  plan.push({handle,rows,productId:product.id});
}
console.log(JSON.stringify({apply,batch,products:plan.map(p=>({handle:p.handle,skus:p.rows.map(x=>x.sku)}))},null,2));
if(apply) for(const {handle,rows,productId} of plan) {
  let product=await find(handle);
  if(product.id!==productId) throw Error('Product changed during import.');
  const images=(product.images??[]).map(image=>({id:image.id,url:image.url}));
  const existing=new Set(images.map(image=>image.url));
  const additions=rows.filter(row=>!existing.has(row.url)).map(row=>({url:row.url}));
  if(additions.length) {
    // Existing images are preserved, including their IDs; variant/price arrays
    // are intentionally never sent. Run with catalog editing paused.
    await call('/admin/products/'+encodeURIComponent(product.id),'POST',{images:[...images,...additions]});
    product=await find(handle);
    if(images.some(image=>!(product.images??[]).some(next=>next.id===image.id&&next.url===image.url))) throw Error('Existing Medusa image changed.');
  }
  for(const row of rows) {
    const variant=product.variants.find(v=>v.sku===row.sku);
    const image=product.images.find(i=>i.url===row.url);
    if(!variant||!image) throw Error('Medusa mapping disappeared '+row.sku);
    if(!(variant.images??[]).some(i=>i.id===image.id)) await call('/admin/products/'+encodeURIComponent(product.id)+'/variants/'+encodeURIComponent(variant.id)+'/images/batch','POST',{add:[image.id]});
  }
  const checked=await find(handle);
  for(const row of rows) {
    const image=checked.images?.find(i=>i.url===row.url);
    const variant=checked.variants?.find(v=>v.sku===row.sku);
    if(!image||!variant?.images?.some(i=>i.id===image.id)) throw Error('Medusa image link not verified '+row.sku);
    console.log('Verified Medusa image link '+row.sku);
  }
}

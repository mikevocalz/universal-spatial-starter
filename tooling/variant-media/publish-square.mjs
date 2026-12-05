import { flags, readPack, sha, label, selectPublicationBatch } from './manifest.mjs';

const { manifestPath, apply, batch } = flags();
const pack = readPack(manifestPath);
const selected = selectPublicationBatch(pack,batch);
const token = process.env.SQUARE_MEDIA_ACCESS_TOKEN;
const merchant = process.env.SQUARE_MEDIA_MERCHANT_ID;
const location = process.env.SQUARE_MEDIA_LOCATION_ID;
const env = process.env.SQUARE_MEDIA_ENVIRONMENT;
const origin = env === 'sandbox' ? 'https://connect.squareupsandbox.com' : env === 'production' ? 'https://connect.squareup.com' : null;
if (!origin || !token || !merchant || !location) throw Error('Set explicit Square media environment, expected merchant, location and merchant token.');

async function call(path, method = 'GET', body) {
  const headers = { Authorization: 'Bearer ' + token, 'Square-Version': '2026-11-18', Accept: 'application/json' };
  const form = body instanceof FormData;
  if (body !== undefined && !form) headers['Content-Type'] = 'application/json';
  const response = await fetch(origin + path, { method, headers, redirect:'error', signal:AbortSignal.timeout(45000), ...(body === undefined ? {} : { body: form ? body : JSON.stringify(body) }) });
  const json = await response.json();
  if (!response.ok || json.errors?.length) throw Error('Square refused ' + method + ' ' + path.split('?')[0] + ' (' + response.status + ')');
  return json;
}
const merchantInfo = await call('/v2/merchants/me');
if (merchantInfo.merchant?.id !== merchant) throw Error('Merchant mismatch; nothing changed.');
const locations = await call('/v2/locations');
if (!locations.locations?.some(l => l.id === location && l.merchant_id === merchant && l.status === 'ACTIVE')) throw Error('Location mismatch; nothing changed.');
const items = [];
let cursor;
const cursors = new Set();
do {
  const result = await call('/v2/catalog/search-catalog-items','POST',{ limit:100, archived_state:'ARCHIVED_STATE_ALL', ...(cursor ? {cursor} : {}) });
  if (!Array.isArray(result.items) && result.items !== undefined) throw Error('Invalid Square catalog.');
  items.push(...(result.items ?? []));
  cursor = result.cursor;
  if (cursor && cursors.has(cursor)) throw Error('Repeated Square catalog cursor.');
  if (cursor) cursors.add(cursor);
} while(cursor);
const bySku = new Map();
for(const item of items) for(const variation of item.item_data?.variations ?? []) {
  const sku=variation.item_variation_data?.sku;
  if(!sku) continue;
  if(bySku.has(sku)) throw Error('Duplicate Square SKU: ' + sku);
  bySku.set(sku,{item,variation});
}
function present(row) {
  return row.is_deleted !== true && !(row.absent_at_location_ids ?? []).includes(location) && (row.present_at_all_locations === true || (row.present_at_location_ids ?? []).includes(location));
}
const plan = selected.assets.map(entry=>{
  const found = bySku.get(entry.sku);
  const price = found?.variation.item_variation_data?.price_money;
  if (!found || found.item.item_data?.name !== entry.title || price?.amount !== entry.priceCents || price.currency !== 'USD' || !present(found.item) || !present(found.variation)) throw Error('Square catalog does not match approved demo SKU ' + entry.sku);
  return {...entry,...found};
});
console.log(JSON.stringify({environment:env,expected:pack.expected,missing:pack.missing.length,blocked:pack.blocked.map(x=>({sku:x.sku,depictedMaterial:x.depictedMaterial})),unpictured:pack.unpictured,batch:selected.batch,batches:selected.batches,apply,targets:plan.map(x=>({sku:x.sku,variantId:x.variation.id,productId:x.item.id}))},null,2));
if (apply) {
  const checked = new Set();
  async function attach(entry,id,dataKey) {
    const current = await call('/v2/catalog/object/' + encodeURIComponent(id));
    const obj=current.object;
    if (obj?.id !== id) throw Error('Square object mismatch.');
    const name = 'ATELIER ' + entry.sku + ' ' + entry.sha256.slice(0,12);
    const request = { idempotency_key:sha(merchant+'|'+id+'|'+entry.sha256), object_id:id, is_primary:false, image:{type:'IMAGE',id:'#variant-media',image_data:{name,caption:entry.title+' — '+label(entry.material)+(entry.review === 'source-preview' ? ' (original catalog preview)' : ' (generated demo preview)')}} };
    // Do not replace existing images. Stable request identity covers retries.
    const form=new FormData();
    form.set('request',new Blob([JSON.stringify(request)],{type:'application/json'}));
    form.set('file',new Blob([entry.bytes],{type:'image/jpeg'}),entry.sku+'.jpg');
    const result=await call('/v2/catalog/images','POST',form);
    const imageId=result.image?.id;
    if(!imageId) throw Error('Square returned no image ID for '+entry.sku);
    const readback=await call('/v2/catalog/object/'+encodeURIComponent(id));
    if(!(readback.object?.[dataKey]?.image_ids??[]).includes(imageId)) throw Error('Square image attachment did not verify for '+entry.sku);
    console.log('Verified Square attachment '+entry.sku+' '+id);
  }
  for(const entry of plan) {
    await attach(entry,entry.variation.id,'item_variation_data');
    if(entry.defaultMaterial === true && !checked.has(entry.item.id)) {
      checked.add(entry.item.id);
      const current=await call('/v2/catalog/object/'+encodeURIComponent(entry.item.id));
      if(!(current.object?.item_data?.image_ids??[]).length) await attach(entry,entry.item.id,'item_data');
    }
  }
}

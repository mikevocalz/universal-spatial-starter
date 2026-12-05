// This plan renames an existing, product-exclusive option value in place.
export type LightingTarget = {
  slug: string
  title: string
  materialOptions: readonly string[]
  materialOptionOverrides?: Readonly<Record<string, string>>
}
type OptionValue = { id: string; value: string }
type ProductOption = { id: string; title: string; values?: OptionValue[] | null }
type Variant = { id: string; sku?: string | null; title?: string | null; options?: OptionValue[] | null; manage_inventory?: boolean; allow_backorder?: boolean }
export type LightingProduct = { id: string; handle: string; title: string; options?: ProductOption[] | null; variants?: Variant[] | null }
export type LightingChange = {
  handle: string; sku: string; productId: string; variantId: string; optionId: string; valueId: string;
  legacy: string; actual: string; label: string; oldValue: string; oldTitle: string;
  manageInventory?: boolean; allowBackorder?: boolean;
}
const label = (key: string) => key.charAt(0).toUpperCase() + key.slice(1).replace(/-/g, " ")
export function planLightingChanges(targets: readonly LightingTarget[], products: readonly LightingProduct[]): LightingChange[] {
  const selected=targets.filter(x=>x.materialOptionOverrides && Object.keys(x.materialOptionOverrides).length>0)
  if(selected.length!==3 || new Set(selected.map(x=>x.slug)).size!==3) throw Error("Expected the three reviewed lighting corrections.")
  return selected.map(target=>{
    const overrides=Object.entries(target.materialOptionOverrides ?? {})
    const pair=overrides[0]
    if(!pair||overrides.length!==1||target.materialOptions.length!==1||target.materialOptions[0]!==pair[0]||!["opal-glass","unglazed-ceramic"].includes(pair[1])) throw Error("Invalid physical material mapping: "+target.slug)
    const [legacy,actual]=pair
    const matches=products.filter(x=>x.handle===target.slug)
    const product=matches[0]
    if(matches.length!==1||!product||product.title!==target.title||product.variants?.length!==1||product.options?.length!==1) throw Error("Unexpected product shape: "+target.slug)
    const variant=product.variants[0]!
    const option=product.options[0]!
    const value=option.values?.[0]
    const sku=target.slug+"-"+legacy
    if(!value||option.title!=="Material"||option.values?.length!==1||variant.sku!==sku||variant.options?.length!==1||variant.options[0]?.id!==value.id||![legacy,actual].includes(value.value)||![label(legacy),legacy,label(actual),actual].includes(variant.title ?? "")) throw Error("Unexpected variant or material option: "+sku)
    if(products.flatMap(x=>x.variants ?? []).filter(x=>x.sku===sku).length!==1) throw Error("Duplicate SKU: "+sku)
    // Global product options can be shared in Medusa 2.16+. Refuse any
    // shared option or value, including an unused linked value on another product.
    if(products.some(x=>x.id!==product.id && ((x.options ?? []).some(o=>o.id===option.id||(o.values ?? []).some(v=>v.id===value.id))||(x.variants ?? []).some(v=>(v.options ?? []).some(o=>o.id===value.id))))) throw Error("Shared option/value needs manual relinking: "+sku)
    return {handle:target.slug,sku,productId:product.id,variantId:variant.id,optionId:option.id,valueId:value.id,legacy,actual,label:label(actual),oldValue:value.value,oldTitle:variant.title!,manageInventory:variant.manage_inventory,allowBackorder:variant.allow_backorder}
  })
}
export function verifyLightingChanges(before: readonly LightingChange[], after: readonly LightingChange[]) {
  if(before.length!==after.length) throw Error("Lighting reconciliation count changed.")
  for(const row of before){
    const next=after.find(x=>x.sku===row.sku)
    if(!next||next.productId!==row.productId||next.variantId!==row.variantId||next.optionId!==row.optionId||next.valueId!==row.valueId||next.oldValue!==row.actual||next.oldTitle!==row.label||next.manageInventory!==row.manageInventory||next.allowBackorder!==row.allowBackorder) throw Error("Lighting reconciliation readback failed: "+row.sku)
  }
}

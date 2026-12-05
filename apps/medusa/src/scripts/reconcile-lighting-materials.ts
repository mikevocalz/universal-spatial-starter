// Operator-only: run in the actual ATELIER Medusa deployment, with the
// existing Payload service account. Default is dry-run; no new products.
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateProductOptionValuesWorkflow, updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows"
import { readCatalog } from "./seed-catalog"
import { type LightingProduct, planLightingChanges, verifyLightingChanges } from "./lighting-material-plan"
import { payloadConfigured, runPayloadSync } from "../payload-sync"
import { PAYLOAD_MODULE } from "../modules/payload"
import type PayloadModuleService from "../modules/payload/service"

export default async function reconcileLightingMaterials({container}: ExecArgs) {
  if(process.env.BUSINESS_SLUG!=="atelier") throw Error("Explicit ATELIER deployment required.")
  if(!payloadConfigured(container)) throw Error("Configure the existing Payload service account first.")
  const apply=process.env.ATELIER_LIGHTING_RECONCILE==="apply"
  const catalog=readCatalog()
  const query=container.resolve(ContainerRegistrationKeys.QUERY)
  const payload=container.resolve<PayloadModuleService>(PAYLOAD_MODULE)
  async function allProducts(): Promise<LightingProduct[]> {
    const all: LightingProduct[]=[]
    for(let skip=0;;skip+=200){
      const {data}=await query.graph({entity:"product",fields:["id","handle","title","options.id","options.title","options.values.id","options.values.value","variants.id","variants.title","variants.sku","variants.manage_inventory","variants.allow_backorder","variants.options.id","variants.options.value"],pagination:{take:200,skip,order:{id:"ASC"}}})
      all.push(...data as LightingProduct[])
      if(data.length<200) break
    }
    if(new Set(all.map(x=>x.id)).size!==all.length) throw Error("Unstable product scan.")
    return all
  }
  const before=planLightingChanges(catalog,await allProducts())
  // Verify all three existing Payload product identities before changing Medusa.
  for(const row of before){
    const {docs}=await payload.find("products",{draft:true,depth:0,limit:2,where:{handle:{equals:row.handle}}})
    if(docs.length!==1||docs[0]?.medusaId!==row.productId) throw Error("Payload product identity mismatch: "+row.handle)
  }
  console.log(JSON.stringify({apply,changes:before},null,2))
  if(!apply) return
  for(const row of before){
    // A retry after either workflow succeeds is safe. Only the actual option
    // value and variant title are changed; no option/variant arrays, prices,
    // stock levels, SKU or IDs are submitted.
    if(row.oldValue!==row.actual) await updateProductOptionValuesWorkflow(container).run({input:{id:row.valueId,update:{value:row.actual}}})
    if(row.oldTitle!==row.label) await updateProductVariantsWorkflow(container).run({input:{product_variants:[{id:row.variantId,title:row.label}]}})
  }
  const after=planLightingChanges(catalog,await allProducts())
  verifyLightingChanges(before,after)
  const result=await runPayloadSync(container,{product_ids:after.map(x=>x.productId)})
  if(!result) throw Error("Payload sync did not execute.")
  for(const row of after){
    const {docs}=await payload.find("option-values",{depth:0,limit:2,where:{medusaId:{equals:row.valueId}}})
    if(docs.length!==1||docs[0]?.value!==row.actual) throw Error("Payload option readback failed: "+row.sku)
    const products=await payload.find("products",{draft:true,depth:0,limit:2,where:{medusaId:{equals:row.productId}}})
    const variants=products.docs[0]?.variants
    if(products.docs.length!==1||!Array.isArray(variants)||!variants.some(v=>v.medusaId===row.variantId&&v.title===row.label)) throw Error("Payload variant readback failed: "+row.sku)
  }
  console.log("Verified all three Medusa option values and synchronized Payload variant labels. Review authored materials and gallery tags before releasing holds.")
}

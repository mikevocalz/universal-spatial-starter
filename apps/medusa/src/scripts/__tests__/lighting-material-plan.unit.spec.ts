import { type LightingProduct, planLightingChanges, verifyLightingChanges } from "../lighting-material-plan"

const entries=[["orb-pendant","ivory-boucle","opal-glass"],["kiln-wall-sconce","travertine","unglazed-ceramic"],["trio-chandelier","ivory-boucle","opal-glass"]] as const
const targets=entries.map(([slug,legacy,actual])=>({slug,title:slug,materialOptions:[legacy],materialOptionOverrides:{[legacy]:actual}}))
function products(): LightingProduct[] {
  return entries.map(([handle,legacy],i)=>({id:"p"+i,handle,title:handle,options:[{id:"o"+i,title:"Material",values:[{id:"v"+i,value:legacy}]}],variants:[{id:"variant"+i,sku:handle+"-"+legacy,title:legacy,options:[{id:"v"+i,value:legacy}],manage_inventory:true,allow_backorder:false}]}))
}
describe("lighting reconciliation",()=>{
  it("preserves all legacy SKU and provider IDs and validates a corrected retry",()=>{
    const before=planLightingChanges(targets,products())
    const changed=products()
    for(const row of before){
      const product=changed.find(x=>x.id===row.productId)!
      product.options![0]!.values![0]!.value=row.actual
      product.variants![0]!.options![0]!.value=row.actual
      product.variants![0]!.title=row.label
    }
    const after=planLightingChanges(targets,changed)
    expect(()=>verifyLightingChanges(before,after)).not.toThrow()
    expect(after.map(x=>x.sku)).toEqual(before.map(x=>x.sku))
    expect(after.every(x=>x.oldTitle===x.label)).toBe(true)
    expect(()=>verifyLightingChanges(before,after.map((x,i)=>i===0?{...x,variantId:"different"}:x))).toThrow()
  })
  it("refuses any shared option or option value and never touches another product",()=>{
    const all=products()
    all.push({id:"other",handle:"sofa",title:"sofa",options:[{id:"different",title:"Material",values:[{id:"v0",value:"ivory-boucle"}]}],variants:[]})
    expect(()=>planLightingChanges(targets,all)).toThrow("Shared option/value")
  })
  it("refuses missing, unexpected or duplicate SKUs",()=>{
    const all=products()
    expect(()=>planLightingChanges(targets,all.slice(1))).toThrow()
    all[0]!.variants![0]!.sku="changed"
    expect(()=>planLightingChanges(targets,all)).toThrow()
  })
})

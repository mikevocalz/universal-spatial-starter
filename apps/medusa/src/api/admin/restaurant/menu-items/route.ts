import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { restaurant } from "../../../../restaurant"
import { upsertMenuItemWorkflow, type UpsertMenuItemInput } from "../../../../workflows/restaurant/upsert-menu-item"

// GET /admin/restaurant/menu-items: menu configuration for every menu item.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const service = restaurant(req.scope)
  const items = (await service.listMenuItems({})) as unknown as { product_id: string }[]
  const rules = await service.menuRules(items.map((i) => i.product_id))
  res.json({ menu_items: rules.items, modifier_groups: rules.groups, modifiers: rules.modifiers })
}

// POST /admin/restaurant/menu-items { product_id, prep_minutes?, groups: [{ name, min_select, max_select, modifiers: [{ name, prices: { usd: 150 } }] }] }
export async function POST(req: AuthenticatedMedusaRequest<Partial<UpsertMenuItemInput>>, res: MedusaResponse) {
  const body = req.body ?? {}
  if (typeof body.product_id !== "string" || !body.product_id) throw new MedusaError(MedusaError.Types.INVALID_DATA, "product_id is required.")
  const { result } = await upsertMenuItemWorkflow(req.scope).run({
    input: { product_id: body.product_id, prep_minutes: body.prep_minutes ?? null, groups: body.groups ?? [] },
  })
  const rules = await restaurant(req.scope).menuRules([body.product_id])
  res.json({ menu_item: result.menu_item, modifier_groups: rules.groups, modifiers: rules.modifiers })
}

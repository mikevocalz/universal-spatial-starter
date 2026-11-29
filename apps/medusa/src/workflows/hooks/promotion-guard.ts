import { MedusaError, Modules, PromotionActions } from "@medusajs/framework/utils"
import { updateCartPromotionsWorkflow } from "@medusajs/medusa/core-flows"

// Medusa accepts any code that exists (@medusajs/core-flows
// dist/cart/steps/get-promotion-codes-to-apply.js) and then silently applies
// nothing when its campaign has ended or it is not active, because
// computeActions only reads active promotions (@medusajs/promotion
// dist/services/promotion-module.js, listActivePromotions_: status active,
// campaign starts_at <= now < ends_at). A shopper would see the code accepted
// and no discount. This hook refuses such a code with a reason instead.
// Hook: dist/cart/workflows/update-cart-promotions.js, createHook("validate", { input, cart }).
updateCartPromotionsWorkflow.hooks.validate(async ({ input }, { container }) => {
  const action = input.action ?? PromotionActions.ADD
  const codes = [...new Set(input.promo_codes ?? [])]
  if (!codes.length || (action !== PromotionActions.ADD && action !== PromotionActions.REPLACE)) return

  const promotions = container.resolve(Modules.PROMOTION)
  const known = await promotions.listPromotions({ code: codes }, { select: ["id", "code"] })
  // listActivePromotions is public on the module service but missing from
  // IPromotionModuleService in @medusajs/types 2.23.1.
  const service = promotions as unknown as {
    listActivePromotions(filters: { code: string[] }, config: { select: string[] }): Promise<{ code?: string | null }[]>
  }
  const active = new Set((await service.listActivePromotions({ code: codes }, { select: ["id", "code"] })).map((p) => p.code))
  const inactive = known.find((p) => p.code && !active.has(p.code))
  if (inactive) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `The promotion code ${inactive.code} has expired or is not active.`)
  }
})

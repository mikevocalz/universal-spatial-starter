import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

import { deliveryQuoteSecret } from "../modules/delivery-providers/config"
import { quoteProblem, verifyQuote } from "../modules/delivery-providers/quote-token"
import { UBER_DIRECT_PROVIDER_ID } from "./runtime"

/**
 * At checkout, a courier shipping method must still carry a valid quote for
 * this cart: the order is dispatched against it straight away, and an expired
 * quote would either fail or be repriced by the courier after the shopper paid.
 * Called from completeCartWorkflow's validate hook (src/workflows/hooks/white-glove-guard.ts).
 */
export async function assertCourierQuotesFresh(container: MedusaContainer, cartId: string, now = new Date()): Promise<void> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart",
    fields: ["id", "currency_code", "shipping_methods.shipping_option_id", "shipping_methods.data"],
    filters: { id: cartId },
  })
  const cart = data[0] as { id: string; currency_code: string; shipping_methods?: ({ shipping_option_id?: string | null; data?: Record<string, unknown> | null } | null)[] | null } | undefined
  const methods = (cart?.shipping_methods ?? []).filter((m) => m?.shipping_option_id)
  if (!cart || !methods.length) return
  const { data: options } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "provider_id"],
    filters: { id: methods.map((m) => m!.shipping_option_id!) },
  })
  const courier = new Set((options as { id: string; provider_id?: string | null }[]).filter((o) => o.provider_id === UBER_DIRECT_PROVIDER_ID).map((o) => o.id))
  for (const method of methods) {
    if (!courier.has(method!.shipping_option_id!)) continue
    const check = verifyQuote(method!.data?.quote_token, deliveryQuoteSecret(), { cartId: cart.id, currency: cart.currency_code, now })
    if (!check.ok) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, quoteProblem(check.reason))
  }
}

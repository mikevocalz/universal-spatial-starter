// POST /store/carts/:id/store-credit { code? }: puts a gift card (by code) or,
// with no code, the signed-in customer's store credit on the bag, for as much
// of the total as the balance covers (src/store-credit.ts applyCreditToCart).
// The ledger is debited only when the order is placed.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { applyCreditToCart } from "../../../../../store-credit"

export const POST = async (req: AuthenticatedMedusaRequest<{ code?: unknown }>, res: MedusaResponse) => {
  const body = (req.body ?? {}) as { code?: unknown }
  await applyCreditToCart(req.scope, req.params.id!, { code: body.code, actorId: req.auth_context?.actor_id ?? null })
  res.json({ cart: await creditSummary(req.scope, req.params.id!) })
}

export async function creditSummary(scope: AuthenticatedMedusaRequest["scope"], cartId: string) {
  const query = scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart",
    fields: ["id", "total", "credit_line_total", "credit_lines.id", "credit_lines.amount", "credit_lines.reference", "credit_lines.reference_id", "credit_lines.metadata"],
    filters: { id: cartId },
  })
  return data[0]
}

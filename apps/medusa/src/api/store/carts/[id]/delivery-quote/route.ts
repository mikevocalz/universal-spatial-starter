import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { quoteCartDelivery } from "../../../../../delivery/quote"

// POST /store/carts/:id/delivery-quote: a courier quote for this bag. The
// response's quote_token goes into POST /store/carts/:id/shipping-methods as
// data.quote_token with the courier shipping option; Medusa then prices the
// option from the signed quote (src/modules/uber-direct-fulfillment).
// Like Medusa's own store cart routes, the cart id is the bearer of access.
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.json({ delivery_quote: await quoteCartDelivery(req.scope, req.params.id!) })
}

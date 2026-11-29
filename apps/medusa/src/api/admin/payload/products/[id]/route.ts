import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { payloadContentStatus } from "../../../../../payload-content"

/**
 * GET /admin/payload/products/:id: the product's content status in Payload,
 * for the product page widget (src/admin/widgets/payload-content.tsx). Needs
 * a signed-in Medusa user, as every /admin route does. A Payload outage
 * answers 502 with a plain message, so the widget can say "couldn't check"
 * instead of "missing".
 */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  try {
    res.json({ content: await payloadContentStatus(req.scope, req.params.id!) })
  } catch (error) {
    req.scope.resolve("logger").warn(`payload: content status for ${req.params.id} failed: ${(error as Error).message}`)
    res.status(502).json({ message: "Payload did not answer. Try again in a minute." })
  }
}

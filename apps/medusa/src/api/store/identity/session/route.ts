// POST /store/identity/session { token }: a Better Auth session JWT in, a
// Medusa customer token out (src/identity/session.ts). The only way a
// customer signs in to Medusa. Answers { token, customer_id, expires_at }.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { exchangeBetterAuthToken } from "../../../../identity/session"

export const POST = async (req: MedusaRequest<{ token?: unknown }>, res: MedusaResponse) => {
  const session = await exchangeBetterAuthToken(req.scope, req.body?.token, {
    url: req.url,
    headers: req.headers as Record<string, unknown>,
    protocol: req.protocol,
  })
  res.set("Cache-Control", "no-store")
  res.status(200).json(session)
}

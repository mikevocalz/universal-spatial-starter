// GET / POST /store/identity/marketing-consent { opted_in }: the signed-in
// customer's marketing choice for this store. Separate from order and
// delivery notifications, which never depend on it. Opting out suppresses
// every marketing send still pending.
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { mapLoyaltyErrors, storeProgram, stringBody } from "../../../../loyalty/http"
import { ledgerDb } from "../../../../loyalty/medusa"
import { readConsent, setConsent } from "../../../../marketing/consent"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const program = await storeProgram(req)
  const consent = await readConsent(ledgerDb(req.scope), program.merchant_id, req.auth_context.actor_id)
  res.set("Cache-Control", "no-store")
  res.json({ marketing_consent: { status: consent.status, updated_at: consent.updated_at } })
}

export const POST = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const program = await storeProgram(req)
  const { opted_in } = stringBody(req)
  if (typeof opted_in !== "boolean") throw new MedusaError(MedusaError.Types.INVALID_DATA, "Send opted_in as true or false.")
  const consent = await mapLoyaltyErrors(() => setConsent(ledgerDb(req.scope), {
    merchantId: program.merchant_id, customerId: req.auth_context.actor_id, status: opted_in ? "opted_in" : "opted_out", source: "storefront", at: new Date(),
  }))
  res.json({ marketing_consent: { status: consent.status, updated_at: consent.updated_at } })
}

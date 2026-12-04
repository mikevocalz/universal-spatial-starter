// GET lists the merchant loyalty programs; POST creates or replaces one.
// Staff-only (Medusa authenticates every /admin route). A program binds one
// merchant to one sales channel; changing the earn or redeem rules needs a
// new policy_version so earlier ledger lines keep the version they used.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { mapLoyaltyErrors, stringBody } from "../../../../loyalty/http"
import { loyalty } from "../../../../loyalty/medusa"
import { parseProgram } from "../../../../loyalty/policy"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  res.json({ programs: await loyalty(req.scope).listPrograms() })
}

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const program = await mapLoyaltyErrors(async () => loyalty(req.scope).saveProgram(parseProgram(stringBody(req))))
  res.json({ program })
}

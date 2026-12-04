import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { refundTickets } from "../../../../box-office"
import { staffBusinessId } from "../../../../ticketing"
import { body, idList, requiredString } from "../../../ticketing-input"
import type { TicketingRefundResponse } from "../../../ticketing-output"

// POST /admin/ticketing/refunds { credential_ids, reason }: refunds tickets
// from one sale. The money goes back first (Square for box-office sales,
// Medusa's payment provider for online ones); the tickets stop admitting and,
// per their type's refund_policy, go back on sale.
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId, userId } = await staffBusinessId(req)
  const input = body(req)
  const result = await refundTickets(req.scope, {
    businessId,
    credentialIds: idList(input, "credential_ids"),
    staffUserId: userId,
    reason: requiredString(input, "reason", 192),
  })
  res.json({ refund: { id: result.refundId, amount_minor: result.amountMinor, credential_ids: result.credentialIds } } satisfies TicketingRefundResponse)
}

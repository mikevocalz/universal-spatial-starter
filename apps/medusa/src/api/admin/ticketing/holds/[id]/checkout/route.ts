import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { checkoutBoxOffice } from "../../../../../../box-office"
import { staffBusinessId } from "../../../../../../ticketing"
import { body, optionalString, requiredString } from "../../../../../ticketing-input"
import { holdJson } from "../../../../../ticketing-output"
import type { TicketingCheckoutResponse } from "../../../../../ticketing-output"

// POST /admin/ticketing/holds/:id/checkout { source_id, idempotency_key, email? }
// Takes the card through Square and, once the server has read the completed
// payment back from Square, issues the tickets. source_id comes from Square's
// Web Payments SDK, Mobile Payments SDK or a Terminal checkout; card numbers
// never reach this server.
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId } = await staffBusinessId(req)
  const input = body(req)
  const sale = await checkoutBoxOffice(req.scope, {
    businessId,
    holdId: req.params.id ?? "",
    sourceId: requiredString(input, "source_id"),
    idempotencyKey: requiredString(input, "idempotency_key", 128),
    email: optionalString(input, "email"),
  })
  res.json({
    hold: holdJson(sale.hold),
    order_id: sale.orderId,
    square_payment_id: sale.squarePaymentId,
    tickets: sale.tickets.map((t) => ({ credential_id: t.credentialId, admits: t.admits, qr_payload: t.qrPayload })),
  } satisfies TicketingCheckoutResponse)
}

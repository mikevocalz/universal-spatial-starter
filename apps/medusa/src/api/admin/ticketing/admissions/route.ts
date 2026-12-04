import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { admit } from "../../../../modules/ticketing/credentials"
import { credentialKeys, staffBusinessId, ticketingDb } from "../../../../ticketing"
import { body, optionalString, requiredString } from "../../../ticketing-input"
import type { TicketingAdmissionResponse } from "../../../ticketing-output"

// POST /admin/ticketing/admissions { payload, session_id? }: the door scanner.
// Admits a valid ticket once. A refused scan answers 200 with the reason, so
// the scanner shows it instead of treating it as a network error.
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { businessId, userId } = await staffBusinessId(req)
  const input = body(req)
  const result = await admit(ticketingDb(req.scope), credentialKeys(), {
    businessId,
    payload: requiredString(input, "payload", 512),
    sessionId: optionalString(input, "session_id", 128) ?? undefined,
    staffUserId: userId,
  })
  if (result.outcome === "admitted") {
    res.json({ admitted: true, credential_id: result.credentialId, admits: result.admits, session_id: result.sessionId } satisfies TicketingAdmissionResponse)
    return
  }
  res.json({ admitted: false, reason: result.reason, message: result.message, admitted_at: result.admittedAt?.toISOString() ?? null } satisfies TicketingAdmissionResponse)
}

import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { fromUber, recordProviderEvent } from "../../../../delivery/events"
import { uberDirectConfig } from "../../../../modules/delivery-providers/config"
import { parseUberEvent, verifyUberSignature } from "../../../../modules/delivery-providers/webhook"

// POST /hooks/delivery/uber-direct: Uber Direct delivery status webhooks.
// The raw body is kept for the signature (src/api/middlewares.ts,
// preserveRawBody). Answers:
// - 404 when Uber Direct is not configured here (nothing to receive);
// - 401 on a missing or wrong signature, before anything is read;
// - 200 once the event is recorded, applied or not (duplicates and stale
//   events included), so Uber stops retrying;
// - 500 when applying it failed, so Uber retries (it retries on 5xx).
export async function POST(req: MedusaRequest & { rawBody?: Buffer }, res: MedusaResponse) {
  const config = uberDirectConfig()
  if (!config) {
    res.status(404).json({ message: "Not found" })
    return
  }
  const signature = req.headers["x-uber-signature"] ?? req.headers["x-postmates-signature"]
  if (!verifyUberSignature(req.rawBody, signature, config.webhookSigningKey)) {
    res.status(401).json({ message: "Invalid signature" })
    return
  }
  const parsed = parseUberEvent(req.body)
  if (parsed.kind === "ignored") {
    res.status(200).json({ received: true, outcome: "ignored" })
    return
  }
  if (parsed.event.liveMode) {
    // This build handles test deliveries only; a live event is not ours to act on.
    req.scope.resolve(ContainerRegistrationKeys.LOGGER).warn("[delivery] ignored a live-mode Uber Direct event")
    res.status(200).json({ received: true, outcome: "ignored" })
    return
  }
  const outcome = await recordProviderEvent(req.scope, fromUber(parsed.event))
  res.status(200).json({ received: true, outcome })
}

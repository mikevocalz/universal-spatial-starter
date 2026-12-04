// POST { merchant_id, campaign_id, segment: { tier?, min_lifetime_points?, members_only? }, send_after? }:
// queues a campaign for the opted-in customers in the segment. Only marketing
// opt-ins are ever in an audience, and each customer is queued once per
// campaign however often this is called. Sending goes through the messaging
// port (src/marketing/ports.ts) on the next marketing-automation run.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { mapLoyaltyErrors, stringBody } from "../../../../loyalty/http"
import { ledgerDb } from "../../../../loyalty/medusa"
import { LoyaltyPolicyError } from "../../../../loyalty/policy"
import { queueCampaign, type Segment } from "../../../../marketing/sends"

export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  const body = stringBody(req)
  const raw = (body.segment ?? {}) as Record<string, unknown>
  const segment: Segment = {}
  if (raw.tier !== undefined) segment.tier = String(raw.tier)
  if (raw.min_lifetime_points !== undefined) {
    if (typeof raw.min_lifetime_points !== "number" || !Number.isInteger(raw.min_lifetime_points) || raw.min_lifetime_points < 0) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "min_lifetime_points must be a whole number.")
    }
    segment.min_lifetime_points = raw.min_lifetime_points
  }
  if (raw.members_only !== undefined) segment.members_only = raw.members_only === true
  const sendAfter = body.send_after === undefined ? new Date() : new Date(String(body.send_after))
  if (Number.isNaN(sendAfter.getTime())) throw new MedusaError(MedusaError.Types.INVALID_DATA, "send_after must be an ISO date-time.")
  const result = await mapLoyaltyErrors(async () => {
    if (typeof body.merchant_id !== "string" || typeof body.campaign_id !== "string") throw new LoyaltyPolicyError("Send merchant_id and campaign_id.")
    return queueCampaign(ledgerDb(req.scope), { merchantId: body.merchant_id, campaignId: body.campaign_id, segment, sendAfter })
  })
  res.json(result)
}

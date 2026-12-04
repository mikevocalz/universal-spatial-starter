import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"

import { PosError, staffAt } from "../../../../../modules/square-sync/pos"
import { squareSyncApi, squareSyncDb } from "../../../../../square-sync"
import { actorId, handle, ids, parse } from "../../../../../api/admin/square-pos/http"

const STATES = ["ACTIVE", "DEACTIVATED", "BLOCKED", "PENDING"] as const

/** POST /admin/square-pos/gift-cards/lookup: a Square gift card's balance by its number (GIFTCARDS_READ). Only the last four characters come back. */
export const POST = async (req: MedusaRequest, res: MedusaResponse) =>
  handle(res, async () => {
    const input = parse(z.object({ square_location_id: ids.location, gan: z.string().trim().regex(/^[0-9]{8,20}$/) }).strict(), req.body)
    const staff = await staffAt(squareSyncDb(req.scope), actorId(req), input.square_location_id, "sell")
    const api = squareSyncApi(req.scope)
    if (!api) throw new PosError("square_unavailable", "Square credentials are not available to Medusa.")
    const card = await api.getGiftCardByGan(staff.merchantId, input.gan).catch((error: unknown) => {
      if ((error as { status?: number }).status === 404) throw new PosError("not_found", "No gift card has that number.")
      throw error
    })
    const state = STATES.find((s) => s === card.state) ?? "PENDING"
    return {
      gift_card_id: card.id,
      state,
      balance: { amount: card.balance_money?.amount ?? 0, currency: card.balance_money?.currency ?? "USD" },
      gan_last_4: input.gan.slice(-4),
    }
  })

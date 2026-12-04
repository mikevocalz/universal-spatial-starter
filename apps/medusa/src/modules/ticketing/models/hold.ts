import { model } from "@medusajs/framework/utils"

// One checkout attempt: a cart online or a sale at the box office. Its tickets
// are reservations. A held hold lapses at `expires_at`; the sweep job marks
// it expired, but capacity stops counting it the moment it lapses. A hold is
// confirmed once payment is verified (box office) or the cart completes
// (online), and gets its order id when the Medusa order exists.
export const TicketHold = model
  .define("ticketing_hold", {
    id: model.id({ prefix: "thold" }).primaryKey(),
    business_id: model.text(),
    session_id: model.text(),
    channel: model.enum(["online", "box_office"]),
    status: model.enum(["held", "confirmed", "released", "expired"]),
    expires_at: model.dateTime(),
    cart_id: model.text().nullable(),
    order_id: model.text().nullable(),
    staff_user_id: model.text().nullable(),
    stock_location_id: model.text().nullable(),
    currency_code: model.text(),
    amount_minor: model.number(),
    email: model.text().nullable(),
    /** The promoter credited with the sale, if any. */
    promoter_id: model.text().nullable(),
    /** Box-office add-ons paid with the tickets: [{ variantId, quantity, unitAmountMinor }]. */
    add_ons: model.json().nullable(),
  })
  .indexes([{ on: ["business_id", "status"] }, { on: ["cart_id"] }, { on: ["order_id"] }, { on: ["status", "expires_at"] }, { on: ["promoter_id"] }])

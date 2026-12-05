import { model } from "@medusajs/framework/utils"

// The agreed terms of a Medusa draft order offered to a business account:
// the lines and prices as issued, the payment terms and the expiry. Accepting
// converts that draft order (Medusa's convertDraftOrderWorkflow) once, and
// only while it still matches this snapshot (src/b2b/quotes.ts).
// `draft_order_id` is unique, so one draft order is one quote; the order
// Medusa creates keeps the draft order's id.
export const B2BQuote = model
  .define("b2b_quote", {
    id: model.id({ prefix: "bquote" }).primaryKey(),
    draft_order_id: model.text().unique(),
    account_id: model.text(),
    customer_id: model.text(),
    currency_code: model.text(),
    /** [{ item_id, variant_id, quantity, unit_price }] as issued. */
    lines: model.json(),
    agreed_subtotal: model.bigNumber(),
    payment_terms: model.enum(["prepaid", "net_15", "net_30", "net_60"]),
    expires_at: model.dateTime(),
    status: model.enum(["issued", "converted", "withdrawn"]).default("issued"),
    issued_by: model.text(),
    order_id: model.text().nullable(),
    po_number: model.text().nullable(),
    accepted_by_customer_id: model.text().nullable(),
    converted_at: model.dateTime().nullable(),
  })
  .indexes([{ on: ["account_id"] }])

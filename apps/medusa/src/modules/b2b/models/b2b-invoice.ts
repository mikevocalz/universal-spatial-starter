import { model } from "@medusajs/framework/utils"

// The invoice for an order a business account committed to by accepting a
// quote. One per quote and one per order. `number` is sequential across the
// store (INV-000001, ...); `due_at` follows from the quote's payment terms.
// What has been paid against it is read from the order's payment
// collections when it is reconciled (src/b2b/invoices.ts), not stored here.
export const B2BInvoice = model
  .define("b2b_invoice", {
    id: model.id({ prefix: "binv" }).primaryKey(),
    number: model.text().unique(),
    account_id: model.text(),
    quote_id: model.text().unique(),
    order_id: model.text().unique(),
    currency_code: model.text(),
    amount: model.bigNumber(),
    payment_terms: model.enum(["prepaid", "net_15", "net_30", "net_60"]),
    po_number: model.text().nullable(),
    issued_at: model.dateTime(),
    due_at: model.dateTime(),
  })
  .indexes([{ on: ["account_id"] }])

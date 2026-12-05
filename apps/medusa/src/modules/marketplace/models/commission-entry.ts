import { model } from "@medusajs/framework/utils"

// An append-only commission ledger. An accrual is written for each
// vendor-owned line when an order is placed (reference "placed"); a reversal
// for the quantity of that line received back on a return (reference: the
// return id). The unique index makes each write happen once however often the
// event is delivered. Amounts are in the currency's main unit, as Medusa's.
// There is no payout state: nothing reads this ledger to pay anyone.
export const CommissionEntry = model
  .define("commission_entry", {
    id: model.id({ prefix: "comm" }).primaryKey(),
    vendor_id: model.text(),
    order_id: model.text(),
    line_item_id: model.text(),
    kind: model.enum(["accrual", "reversal"]),
    reference: model.text(),
    quantity: model.number(),
    currency_code: model.text(),
    /** The line's net amount (after discounts, before tax) for `quantity`; negative for a reversal. */
    gross_amount: model.bigNumber(),
    rate_bps: model.number(),
    /** The marketplace's commission on `gross_amount`; negative for a reversal. */
    commission_amount: model.bigNumber(),
  })
  .indexes([
    { on: ["line_item_id", "kind", "reference"], unique: true },
    { on: ["vendor_id"] },
    { on: ["order_id"] },
  ])

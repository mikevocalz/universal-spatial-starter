import { model } from "@medusajs/framework/utils"

// One thing a placed order gave its customer: access to a download, or one
// gift card. A line of three gift cards has three grants (unit 0, 1, 2); a
// download has one per line. The unique (line, unit) pair means a redelivered
// order.placed event cannot grant twice.
export const DigitalGrant = model
  .define("digital_grant", {
    id: model.id({ prefix: "dgrant" }).primaryKey(),
    order_id: model.text(),
    line_item_id: model.text(),
    unit_index: model.number().default(0),
    customer_id: model.text(),
    variant_id: model.text().nullable(),
    kind: model.enum(["download", "gift_card"]),
    title: model.text(),
    /** The File Module file a download serves. */
    file_id: model.text().nullable(),
    /** The gift card's account in the store-credit ledger. */
    credit_account_id: model.text().nullable(),
    /**
     * The gift card code, kept so the buyer can read it again from their
     * order. The ledger holds only its hash; this row is served to the
     * order's own signed-in customer and to nobody else.
     */
    code: model.text().nullable(),
    revoked_at: model.dateTime().nullable(),
  })
  .indexes([
    { on: ["line_item_id", "unit_index"], unique: true, where: "deleted_at IS NULL" },
    { on: ["customer_id"], where: "deleted_at IS NULL" },
    { on: ["order_id"], where: "deleted_at IS NULL" },
  ])

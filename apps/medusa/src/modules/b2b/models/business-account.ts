import { model } from "@medusajs/framework/utils"

// A business that buys on agreed terms. Its buyers are Medusa customers, and
// its negotiated prices are Medusa price lists whose rules target the
// account's own customer group (`customer.groups.id`), as in Medusa's B2B
// recipe (https://docs.medusajs.com/resources/recipes/b2b). The group holds
// only the buyers of an approved account: src/b2b/accounts.ts adds and
// removes them, so a pending or suspended account's buyers pay retail.
export const BusinessAccount = model
  .define("business_account", {
    id: model.id({ prefix: "bacct" }).primaryKey(),
    name: model.text(),
    customer_group_id: model.text().unique(),
    status: model.enum(["pending", "approved", "suspended"]).default("pending"),
    payment_terms: model.enum(["prepaid", "net_15", "net_30", "net_60"]).default("prepaid"),
    /** A quote is accepted into an order only with the buyer's purchase-order number. */
    po_required: model.boolean().default(false),
    /** The Medusa Admin user who last approved it. */
    approved_by: model.text().nullable(),
    approved_at: model.dateTime().nullable(),
  })

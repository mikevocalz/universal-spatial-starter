import { model } from "@medusajs/framework/utils"

// A person who works for one vendor. A vendor token names this row as its
// actor (actor_type "vendor"), and every /vendors route scopes to its vendor.
// Staff add the person and hand them a one-time invite; the person signs up
// with Medusa's emailpass provider under the same email and redeems the
// invite, which links their auth identity to this row
// (src/marketplace/vendor-invites.ts). Only a hash of the invite is stored.
export const VendorAdmin = model
  .define("vendor_admin", {
    id: model.id({ prefix: "vadm" }).primaryKey(),
    vendor_id: model.text(),
    email: model.text().unique(),
    auth_identity_id: model.text().nullable(),
    invite_token_hash: model.text().nullable(),
    invite_expires_at: model.dateTime().nullable(),
  })
  .indexes([{ on: ["vendor_id"] }])

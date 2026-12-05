import { model } from "@medusajs/framework/utils"

// A customer who buys for one business account. `buyer` may build carts at
// the account's prices and read its quotes; `approver` and `admin` may also
// accept a quote into an order, committing the account to its terms.
export const BusinessBuyer = model
  .define("business_buyer", {
    id: model.id({ prefix: "bbuyer" }).primaryKey(),
    account_id: model.text(),
    customer_id: model.text().unique(),
    role: model.enum(["buyer", "approver", "admin"]).default("buyer"),
  })
  .indexes([{ on: ["account_id"] }])

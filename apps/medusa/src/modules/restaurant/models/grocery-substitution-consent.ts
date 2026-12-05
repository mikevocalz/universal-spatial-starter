import { model } from "@medusajs/framework/utils"

// A shopper's explicit preference; never a payment or fulfillment approval.
// The identifying tuple and price ceiling are frozen once the row is created.
export const GrocerySubstitutionConsent = model.define("grocery_substitution_consent", {
  id: model.id({ prefix: "gsc" }).primaryKey(),
  cart_id: model.text(),
  line_id: model.text(),
  original_variant_id: model.text(),
  substitute_variant_id: model.text().nullable(),
  location_id: model.text(),
  currency_code: model.text(),
  quantity: model.number(),
  max_unit_minor: model.number(),
  version: model.number(),
  last_request_id: model.text(),
}).indexes([{ on: ["cart_id", "line_id"], unique: true }])

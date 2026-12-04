import { model } from "@medusajs/framework/utils"

// Someone who sells a business's events: sales are credited to them through a
// tracking code on store holds or a promoter id on box-office holds.
// commission_bps is reported only; nothing here pays anyone.
export const TicketPromoter = model
  .define("ticketing_promoter", {
    id: model.id({ prefix: "tprm" }).primaryKey(),
    business_id: model.text(),
    name: model.text(),
    contact_email: model.text().nullable(),
    tracking_code: model.text(),
    commission_bps: model.number().nullable(),
  })
  .indexes([{ on: ["business_id", "tracking_code"], unique: true }])

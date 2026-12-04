import { model } from "@medusajs/framework/utils"

// One admission credential per ticket. The QR payload carries its id and is
// signed with a server key (src/modules/ticketing/credentials.ts); the row
// decides whether it still admits.
export const TicketCredential = model
  .define("ticketing_credential", {
    id: model.id({ prefix: "tcred" }).primaryKey(),
    business_id: model.text(),
    reservation_id: model.text(),
    session_id: model.text(),
    order_id: model.text(),
    admits: model.number(),
    status: model.enum(["active", "admitted", "revoked"]),
    admitted_at: model.dateTime().nullable(),
    admitted_by: model.text().nullable(),
    revoked_at: model.dateTime().nullable(),
    revoke_reason: model.text().nullable(),
  })
  .indexes([{ on: ["order_id"] }, { on: ["reservation_id"], unique: true }, { on: ["session_id", "status"] }])

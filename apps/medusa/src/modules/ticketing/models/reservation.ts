import { model } from "@medusajs/framework/utils"

// One ticket in a hold: a general admission place (or a group's places), or
// one reserved seat. The partial unique index on (session_id, seat_id) for
// live rows is in the constraints migration, because the DML cannot express it.
export const TicketReservation = model
  .define("ticketing_reservation", {
    id: model.id({ prefix: "tres" }).primaryKey(),
    business_id: model.text(),
    hold_id: model.text(),
    session_id: model.text(),
    ticket_type_id: model.text(),
    seat_id: model.text().nullable(),
    /** The type's admits, frozen when held. */
    people: model.number(),
    unit_amount_minor: model.number(),
    status: model.enum(["held", "sold", "released", "refunded"]),
    /** False when a refund kept the places out of sale (refund_policy no_restock). */
    restocked: model.boolean().default(true),
    /** For an upgrade, the sold reservation this one replaces. */
    upgrade_of_reservation_id: model.text().nullable(),
  })
  .indexes([{ on: ["hold_id"] }, { on: ["session_id", "ticket_type_id", "status"] }])

import { model } from "@medusajs/framework/utils"

// One order line as the kitchen cooks it: a snapshot of the title, quantity
// and chosen modifiers taken when the order was placed.
export const KitchenTicketItem = model.define("kitchen_ticket_item", {
  id: model.id({ prefix: "ktit" }).primaryKey(),
  ticket_id: model.text().index(),
  /** The Medusa order line item (ordli_…). */
  line_item_id: model.text(),
  title: model.text(),
  quantity: model.number(),
  /** [{ id, group, name }] as chosen. */
  modifiers: model.json(),
  note: model.text().nullable(),
  status: model.enum(["active", "rejected"]).default("active"),
  rejected_reason: model.text().nullable(),
})

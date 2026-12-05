import { model } from "@medusajs/framework/utils"

// The ticket's timeline: one row per change. A staff screen sends a
// request_id with each change, so a retried request (a dropped connection, an
// offline tablet catching up) is recognised and not applied twice. A row that
// should tell the customer names the notification event; notified_at is set
// once the notification port took it.
export const KitchenTicketEvent = model
  .define("kitchen_ticket_event", {
    id: model.id({ prefix: "ktev" }).primaryKey(),
    ticket_id: model.text(),
    action: model.text(),
    from_status: model.text().nullable(),
    to_status: model.text(),
    actor_id: model.text().nullable(),
    request_id: model.text().nullable(),
    notification_event: model.text().nullable(),
    notified_at: model.dateTime().nullable(),
  })
  .indexes([
    { on: ["ticket_id"] },
    { on: ["ticket_id", "request_id"], unique: true, where: "request_id IS NOT NULL" },
  ])

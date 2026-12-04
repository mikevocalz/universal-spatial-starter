import type { MedusaContainer } from "@medusajs/framework/types"

import { dispatchTicketDeliveries, TICKET_DELIVERY_SENDER, type TicketDeliverySender } from "../modules/ticketing/delivery"
import { credentialKeys, ticketingDb } from "../ticketing"

// Sends queued ticket deliveries through the sender the messaging module
// registers under TICKET_DELIVERY_SENDER (src/modules/ticketing/delivery.ts).
// Without one, deliveries wait in ticketing_delivery and nothing is lost.
export default async function job(container: MedusaContainer) {
  const sender = container.hasRegistration(TICKET_DELIVERY_SENDER) ? container.resolve<TicketDeliverySender>(TICKET_DELIVERY_SENDER) : null
  await dispatchTicketDeliveries(ticketingDb(container), credentialKeys(), sender)
}

export const config = {
  name: "dispatch-ticket-deliveries",
  schedule: "* * * * *",
}

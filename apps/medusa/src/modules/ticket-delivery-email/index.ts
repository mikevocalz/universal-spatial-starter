import { Module } from "@medusajs/framework/utils"

import { TICKET_DELIVERY_SENDER } from "../ticketing/delivery"
import { readResendConfig } from "../business-notifications/providers"
import TicketDeliveryEmailService, { type TicketDeliveryEmailOptions } from "./service"

// Registers the ticket email sender in the Medusa container under
// TICKET_DELIVERY_SENDER, which the dispatch-ticket-deliveries job resolves.
export default Module(TICKET_DELIVERY_SENDER, { service: TicketDeliveryEmailService })

/**
 * The module entry for medusa-config, or none when Resend is not configured.
 * Without it the job finds no sender and deliveries wait in ticketing_delivery
 * instead of burning their eight attempts.
 */
export function ticketDeliveryEmailModule(env: NodeJS.ProcessEnv = process.env): { resolve: string; options: TicketDeliveryEmailOptions }[] {
  const resend = readResendConfig(env)
  if (!resend) return []
  const timeZone = env.BUSINESS_NOTIFICATION_TIME_ZONE?.trim() || undefined
  return [{ resolve: "./src/modules/ticket-delivery-email", options: { ...resend, ...(timeZone ? { timeZone } : {}) } }]
}

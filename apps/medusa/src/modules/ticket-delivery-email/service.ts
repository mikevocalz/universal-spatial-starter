import type { TicketDeliveryMessage, TicketDeliverySender } from "../ticketing/delivery"
import { resendProvider, type ChannelProvider, type ResendClient, type ResendConfig } from "../business-notifications/providers"
import { ticketDeliveryMail } from "./mail"

export type TicketDeliveryEmailOptions = ResendConfig & { timeZone?: string }

/**
 * Sends issued tickets by email through the business-notifications Resend
 * provider. The ticketing delivery id is the Resend idempotency key, so a
 * retry after a lost reply is the same email to Resend for 24 hours.
 * A ProviderError's message is already redacted before ticketing stores it.
 */
export function ticketEmailSender(options: TicketDeliveryEmailOptions, client?: ResendClient): TicketDeliverySender {
  const provider: ChannelProvider = resendProvider(options, client)
  return {
    async send(message: TicketDeliveryMessage) {
      const mail = ticketDeliveryMail(message, options.timeZone)
      await provider.send({ deliveryId: `ticket-${message.deliveryId}`, to: message.email, ...mail })
    },
  }
}

export default class TicketDeliveryEmailService implements TicketDeliverySender {
  private readonly sender: TicketDeliverySender

  constructor(_container: unknown, options: TicketDeliveryEmailOptions) {
    this.sender = ticketEmailSender(options)
  }

  send(message: TicketDeliveryMessage): Promise<void> {
    return this.sender.send(message)
  }
}

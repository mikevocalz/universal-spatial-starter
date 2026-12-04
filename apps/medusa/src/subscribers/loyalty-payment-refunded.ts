import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { reverseForRefundedPayment } from "../loyalty/medusa"

// payment.refunded carries the payment id (@medusajs/utils PaymentEvents.REFUNDED).
// Each refund on the order reverses its share of the points the order earned
// (src/loyalty/policy.ts reversedPointsTarget), once per refund id.
export default async function loyaltyPaymentRefunded({ event, container }: SubscriberArgs<{ id: string }>) {
  await reverseForRefundedPayment(container, event.data.id)
}

export const config: SubscriberConfig = {
  event: "payment.refunded",
  context: { subscriberId: "loyalty-payment-refunded" },
}

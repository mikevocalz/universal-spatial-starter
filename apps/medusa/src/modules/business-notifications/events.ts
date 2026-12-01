export type CustomerOrderEvent = "order_accepted" | "ready_for_pickup" | "out_for_delivery" | "delivered"
export type NotificationChannel = "sms" | "email" | "push"

export function orderNotificationKey(
  input: { merchantId: string; orderId: string; occurrenceId: string; event: CustomerOrderEvent; channel: NotificationChannel },
): string {
  // Persist this key with a UNIQUE constraint before dispatch. occurrenceId is
  // the durable workflow event id, not a new UUID for each retry. Empty ids
  // would collapse distinct occurrences into one key and drop a notification.
  for (const value of [input.merchantId, input.orderId, input.occurrenceId]) {
    if (typeof value !== "string" || value.trim() === "") throw new Error("Notification key fields must be non-empty")
  }
  return JSON.stringify([input.merchantId, input.orderId, input.occurrenceId, input.event, input.channel])
}

/**
 * SMS needs a recorded transactional opt-in for this merchant, no STOP since,
 * and a verified number. Email and push here are transactional order updates.
 */
export function orderNotificationChannels(input: {
  smsOptedIn: boolean
  smsStopped: boolean
  verifiedPhone: boolean
  emailAvailable: boolean
  pushAllowed: boolean
}): NotificationChannel[] {
  const channels: NotificationChannel[] = []
  if (input.smsOptedIn && !input.smsStopped && input.verifiedPhone) channels.push("sms")
  if (input.emailAvailable) channels.push("email")
  if (input.pushAllowed) channels.push("push")
  return channels
}

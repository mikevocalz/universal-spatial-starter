export type CustomerOrderEvent = "order_accepted" | "ready_for_pickup" | "out_for_delivery" | "delivered"
export type NotificationChannel = "sms" | "email" | "push"

export function orderNotificationKey(
  input: { merchantId: string; orderId: string; occurrenceId: string; event: CustomerOrderEvent; channel: NotificationChannel },
): string {
  // Persist this key with a UNIQUE constraint before dispatch. occurrenceId is
  // the durable workflow event id, not a new UUID for each retry.
  return JSON.stringify([input.merchantId, input.orderId, input.occurrenceId, input.event, input.channel])
}

export function orderNotificationChannels(input: {
  transactionalSmsAllowed: boolean
  verifiedPhone: boolean
  emailAvailable: boolean
  pushAllowed: boolean
}): NotificationChannel[] {
  const channels: NotificationChannel[] = []
  if (input.transactionalSmsAllowed && input.verifiedPhone) channels.push("sms")
  if (input.emailAvailable) channels.push("email")
  if (input.pushAllowed) channels.push("push")
  return channels
}

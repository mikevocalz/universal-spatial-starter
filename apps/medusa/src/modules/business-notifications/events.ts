// The transactional notification catalogue and the per-channel consent policy.
// Producers name an event from this list; the dispatcher decides per channel,
// at send time, whether the recipient may receive it (consent can change
// between enqueue and send, so it is never decided at enqueue).

/** Order lifecycle events a customer is told about. */
export const ORDER_EVENTS = ["order_accepted", "ready_for_pickup", "out_for_delivery", "delivered", "delivery_rescheduled"] as const
/** Appointment events (consultations, white-glove visits). */
export const APPOINTMENT_EVENTS = ["appointment_booked", "appointment_moved", "appointment_cancelled"] as const

export type CustomerOrderEvent = (typeof ORDER_EVENTS)[number]
export type AppointmentEvent = (typeof APPOINTMENT_EVENTS)[number]
export type NotificationEvent = CustomerOrderEvent | AppointmentEvent

export const NOTIFICATION_CHANNELS = ["sms", "email", "push"] as const
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number]

export const NOTIFICATION_EVENTS: readonly NotificationEvent[] = [...ORDER_EVENTS, ...APPOINTMENT_EVENTS]

export function isNotificationEvent(value: unknown): value is NotificationEvent {
  return typeof value === "string" && (NOTIFICATION_EVENTS as readonly string[]).includes(value)
}

/** Which kind of record an event is about. */
export function subjectTypeOf(event: NotificationEvent): "order" | "appointment" {
  return (ORDER_EVENTS as readonly string[]).includes(event) ? "order" : "appointment"
}

/** Why a channel was not used. Stored on the delivery row; contains no PII. */
export type SuppressionReason =
  | "no_sms_consent"
  | "sms_stopped"
  | "phone_unverified"
  | "consent_phone_mismatch"
  | "no_email"
  | "email_disabled"
  | "no_push_token"
  | "push_disabled"
  | "producer_opted_out"

export type ChannelEligibilityInput = {
  /** Better Auth's verified number (E.164), if the identity has one. */
  verifiedPhone: string | undefined
  /** The number the customer consented to receive SMS on, if consent is current. */
  smsConsentPhone: string | undefined
  /** True when the number has sent STOP and not START since. */
  smsStopped: boolean
  email: string | undefined
  emailEnabled: boolean
  pushTokens: string[]
  pushEnabled: boolean
}

/**
 * SMS needs three separate facts: a number Better Auth verified, a recorded
 * transactional opt-in for that same number, and no STOP from it since.
 * Verification alone is never consent. Email and push are transactional
 * order/appointment updates the customer can switch off.
 */
export function channelEligibility(
  channel: NotificationChannel,
  input: ChannelEligibilityInput,
): { ok: true } | { ok: false; reason: SuppressionReason } {
  switch (channel) {
    case "sms":
      if (!input.smsConsentPhone) return { ok: false, reason: "no_sms_consent" }
      if (!input.verifiedPhone) return { ok: false, reason: "phone_unverified" }
      if (input.verifiedPhone !== input.smsConsentPhone) return { ok: false, reason: "consent_phone_mismatch" }
      if (input.smsStopped) return { ok: false, reason: "sms_stopped" }
      return { ok: true }
    case "email":
      if (!input.email) return { ok: false, reason: "no_email" }
      if (!input.emailEnabled) return { ok: false, reason: "email_disabled" }
      return { ok: true }
    case "push":
      if (!input.pushEnabled) return { ok: false, reason: "push_disabled" }
      if (input.pushTokens.length === 0) return { ok: false, reason: "no_push_token" }
      return { ok: true }
  }
}

/** The channels that would be used right now, in send order. */
export function orderNotificationChannels(input: ChannelEligibilityInput): NotificationChannel[] {
  return NOTIFICATION_CHANNELS.filter((channel) => channelEligibility(channel, input).ok)
}

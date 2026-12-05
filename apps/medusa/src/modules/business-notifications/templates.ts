// Message text for each event. Rendered at send time from the notification's
// template references only (order number, appointment time), so the outbox
// never stores message text. Copy is short, factual and carries no marketing:
// these are transactional messages.
import type { NotificationChannel, NotificationEvent } from "./events"
import type { NotificationContext } from "./outbox"

export type RenderedMessage = { subject: string; text: string; data: Record<string, string> }

const BRAND = "ATELIER"

function when(iso: string | undefined, timeZone: string): string {
  if (!iso) return "the time you chose"
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(iso))
}

function orderLabel(context: NotificationContext): string {
  return context.displayId === undefined ? "Your order" : `Your order #${context.displayId}`
}

const COPY: Record<NotificationEvent, (context: NotificationContext, timeZone: string) => { subject: string; body: string }> = {
  order_accepted: (c) => ({ subject: "We have your order", body: `${orderLabel(c)} is confirmed. We will tell you when it is on its way.` }),
  ready_for_pickup: (c) => ({ subject: "Ready for pickup", body: `${orderLabel(c)} is ready for pickup. Bring your order number.` }),
  out_for_delivery: (c) => ({ subject: "On its way", body: `${orderLabel(c)} has left us and is on its way to you.` }),
  delivery_rescheduled: (c, tz) => ({
    subject: "Delivery rescheduled",
    body: c.startsAt && c.endsAt
      ? `${orderLabel(c)} was rescheduled for delivery from ${when(c.startsAt, c.timeZone ?? tz)} to ${when(c.endsAt, c.timeZone ?? tz)} (${c.timeZone ?? tz}).`
      : `The delivery window for ${orderLabel(c).toLowerCase()} has changed.`,
  }),
  delivered: (c) => ({ subject: "Delivered", body: `${orderLabel(c)} has been delivered.` }),
  appointment_booked: (c, tz) => ({ subject: "Appointment booked", body: `Your appointment is booked for ${when(c.startsAt, tz)}.` }),
  appointment_moved: (c, tz) => ({ subject: "Appointment moved", body: `Your appointment has moved to ${when(c.startsAt, tz)}.` }),
  appointment_cancelled: (c, tz) => ({ subject: "Appointment cancelled", body: `Your appointment for ${when(c.startsAt, tz)} is cancelled.` }),
}

/**
 * The words for one channel. SMS adds the opt-out line US carriers expect on
 * every business message.
 */
export function renderMessage(
  event: NotificationEvent,
  channel: NotificationChannel,
  context: NotificationContext,
  subject: { type: string; id: string },
  timeZone = "America/New_York",
): RenderedMessage {
  const { subject: title, body } = COPY[event](context, timeZone)
  const text = channel === "sms" ? `${BRAND}: ${body} Reply STOP to opt out.` : channel === "email" ? `${body}\n\n${BRAND}` : body
  return { subject: `${BRAND}: ${title}`, text, data: { event, [`${subject.type}Id`]: subject.id } }
}

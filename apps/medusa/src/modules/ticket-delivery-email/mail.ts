// The ticket email: one message per paid sale, listing every ticket with the
// signed code the door scanner reads. Rendered from the delivery message
// (src/modules/ticketing/delivery.ts) at send time; nothing here is stored.
// Same shape as Payload's auth mail (packages/payload/src/auth/templates.ts):
// subject, a text part and an HTML part with every value escaped.
import type { DeliveredTicket, TicketDeliveryMessage } from "../ticketing/delivery"

const BRAND = "ATELIER"
const SANS = "Helvetica, Arial, sans-serif"
const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"

export type TicketMail = { subject: string; text: string; html: string }

export function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;")
}

function when(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "full", timeStyle: "short", timeZone }).format(new Date(iso))
}

function ticketLines(ticket: DeliveredTicket, timeZone: string): string[] {
  const lines = [ticket.eventTitle, when(ticket.startsAt, timeZone), ticket.admits > 1 ? `${ticket.ticketTypeName}, admits ${ticket.admits}` : ticket.ticketTypeName]
  if (ticket.seat) lines.push(`Row ${ticket.seat.row}, seat ${ticket.seat.number}`)
  return lines
}

export function ticketDeliveryMail(message: TicketDeliveryMessage, timeZone = "America/New_York"): TicketMail {
  const count = message.tickets.length
  const subject = count === 1 ? `${BRAND}: Your ticket` : `${BRAND}: Your ${count} tickets`
  const intro = count === 1 ? "Here is your ticket. Show the code below at the door." : `Here are your ${count} tickets. Show each code below at the door.`
  const text = [
    intro,
    ...message.tickets.map((ticket) => [...ticketLines(ticket, timeZone), `Code: ${ticket.qrPayload}`].join("\n")),
    "Each code admits once. Keep this email until you have been let in.",
    BRAND,
  ].join("\n\n")
  const paragraph = (value: string) => `<p style="margin:0 0 16px;font-family:${SANS};font-size:16px;line-height:24px;">${escapeHtml(value)}</p>`
  const tickets = message.tickets
    .map(
      (ticket) =>
        `<div style="margin:0 0 24px;padding:16px;border:1px solid currentColor;">` +
        ticketLines(ticket, timeZone)
          .map((line, i) => `<p style="margin:0 0 4px;font-family:${SANS};font-size:${i === 0 ? 18 : 15}px;${i === 0 ? "font-weight:600;" : ""}">${escapeHtml(line)}</p>`)
          .join("") +
        `<p style="margin:12px 0 0;font-family:${MONO};font-size:12px;line-height:18px;word-break:break-all;">${escapeHtml(ticket.qrPayload)}</p>` +
        `</div>`,
    )
    .join("")
  const html =
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(subject)}</title></head>` +
    `<body style="margin:0;padding:32px 16px;"><div style="max-width:560px;margin:0 auto;">` +
    `<p style="margin:0 0 24px;font-family:${SANS};font-size:13px;font-weight:700;letter-spacing:.2em;">${BRAND}</p>` +
    paragraph(intro) +
    tickets +
    paragraph("Each code admits once. Keep this email until you have been let in.") +
    `</div></body></html>`
  return { subject, text, html }
}

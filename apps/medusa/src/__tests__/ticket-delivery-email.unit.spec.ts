import { ticketDeliveryEmailModule } from "../modules/ticket-delivery-email"
import { ticketDeliveryMail } from "../modules/ticket-delivery-email/mail"
import { ticketEmailSender } from "../modules/ticket-delivery-email/service"
import { ProviderError, type ResendClient } from "../modules/business-notifications/providers"
import type { TicketDeliveryMessage } from "../modules/ticketing/delivery"

const message: TicketDeliveryMessage = {
  deliveryId: "tdel_1",
  businessId: "atelier",
  orderId: "order_1",
  email: "ada@atelier.test",
  tickets: [
    { credentialId: "cred_1", qrPayload: "ATQ1.k1.body.sig", eventTitle: "Spring <Launch>", startsAt: "2027-03-04T23:00:00.000Z", ticketTypeName: "Runway seat", admits: 1, seat: { row: "A", number: "4" } },
    { credentialId: "cred_2", qrPayload: "ATQ1.k1.body2.sig2", eventTitle: "Spring <Launch>", startsAt: "2027-03-04T23:00:00.000Z", ticketTypeName: "Pair", admits: 2, seat: null },
  ],
}

function fakeResend(answer: Awaited<ReturnType<ResendClient["emails"]["send"]>>) {
  const calls: Parameters<ResendClient["emails"]["send"]>[] = []
  const client: ResendClient = { emails: { send: async (...args) => (calls.push(args), answer) } }
  return { client, calls }
}

describe("ticket delivery email", () => {
  it("lists every ticket with its code, seat and admits, and escapes the HTML part", () => {
    const mail = ticketDeliveryMail(message, "America/New_York")
    expect(mail.subject).toBe("ATELIER: Your 2 tickets")
    expect(mail.text).toContain("Code: ATQ1.k1.body.sig")
    expect(mail.text).toContain("Code: ATQ1.k1.body2.sig2")
    expect(mail.text).toContain("Row A, seat 4")
    expect(mail.text).toContain("Pair, admits 2")
    expect(mail.text).toContain("Thursday, March 4, 2027 at 6:00 PM")
    expect(mail.html).toContain("Spring &lt;Launch&gt;")
    expect(mail.html).not.toContain("<Launch>")
    expect(ticketDeliveryMail({ ...message, tickets: [message.tickets[0]!] }).subject).toBe("ATELIER: Your ticket")
  })

  it("sends through Resend with the ticketing delivery id as its idempotency key", async () => {
    const resend = fakeResend({ data: { id: "email_1" }, error: null })
    await ticketEmailSender({ apiKey: "re_test", from: "ATELIER <tickets@atelier.test>" }, resend.client).send(message)
    const [payload, options] = resend.calls[0]!
    expect(payload).toMatchObject({ from: "ATELIER <tickets@atelier.test>", to: ["ada@atelier.test"], subject: "ATELIER: Your 2 tickets" })
    expect(options.idempotencyKey).toBe("ticket-tdel_1")
  })

  it("throws a provider refusal so ticketing keeps the delivery pending for a retry", async () => {
    const resend = fakeResend({ data: null, error: { name: "internal_server_error", message: "down", statusCode: 500 } })
    await expect(ticketEmailSender({ apiKey: "re_test", from: "tickets@atelier.test" }, resend.client).send(message)).rejects.toBeInstanceOf(ProviderError)
  })

  it("is registered in medusa-config only when Resend is configured", () => {
    expect(ticketDeliveryEmailModule({})).toEqual([])
    expect(ticketDeliveryEmailModule({ RESEND_API_KEY: "re_test" })).toEqual([])
    expect(ticketDeliveryEmailModule({ RESEND_API_KEY: "re_test", BUSINESS_NOTIFICATION_EMAIL_FROM: "tickets@atelier.test" })).toEqual([
      { resolve: "./src/modules/ticket-delivery-email", options: { apiKey: "re_test", from: "tickets@atelier.test" } },
    ])
  })
})

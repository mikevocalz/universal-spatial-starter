// One real order through the notification outbox with Twilio's test
// credentials (https://www.twilio.com/docs/iam/test-credentials): Twilio
// validates the request and answers as it would live, but sends no SMS and
// charges nothing. From is Twilio's magic number +15005550006; To is a valid
// number that Twilio test mode accepts, and +15005550001, the magic invalid
// number, for the refusal. Email and push go to test doubles.
//
// Label: Twilio test credentials. Not part of `pnpm test`: run
// scripts/notifications-twilio-acceptance.sh, which reads the credentials
// from the macOS Keychain (service twilio-test). Without them the suite fails
// at the start instead of passing. It prints the log lines and outbox rows,
// with phone numbers masked.
import { randomBytes } from "node:crypto"

import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules, generateJwtToken } from "@medusajs/framework/utils"

import { dispatchDueNotifications } from "../../src/modules/business-notifications/dispatcher"
import type { OutboxConnection } from "../../src/modules/business-notifications/outbox"
import { providersFromEnv, type ChannelProvider } from "../../src/modules/business-notifications/providers"
import { maskPhone } from "../../src/modules/business-notifications/redact"
import { dispatchDepsFor } from "../../src/modules/business-notifications/runtime"
import { twilioSignature } from "../../src/modules/business-notifications/twilio-webhooks"
import { SYSTEM_PROVIDER_ID } from "../../src/payment-providers"
import { seedStore } from "../../src/scripts/seed"
import { address, adminSession, eventQueueDrained, type Api, type Headers } from "../helpers"

jest.setTimeout(240 * 1000)

const SID = process.env.TWILIO_TEST_ACCOUNT_SID?.trim() ?? ""
const TOKEN = process.env.TWILIO_TEST_AUTH_TOKEN?.trim() ?? ""
if (!SID || !TOKEN) throw new Error("Twilio test credentials are missing: run scripts/notifications-twilio-acceptance.sh")

// Twilio refuses a callback URL on a reserved test domain (error 21609), so
// this uses example.com, which Twilio accepts and never calls back here.
const BASE = "https://medusa.example.com"
process.env.BUSINESS_NOTIFICATION_CAPTURE_ENABLED = "true"
process.env.TWILIO_ACCOUNT_SID = SID
process.env.TWILIO_AUTH_TOKEN = TOKEN
process.env.TWILIO_FROM_NUMBER = "+15005550006"
delete process.env.TWILIO_MESSAGING_SERVICE_SID
process.env.TWILIO_WEBHOOK_BASE_URL = BASE

const VALID = "+14108675310"
const INVALID = "+15005550001"
const USER_ID = "twilio-test-user"

const double = (channel: "email" | "push"): ChannelProvider => ({ channel, send: async () => ({ providerMessageId: `${channel}_${randomBytes(8).toString("hex")}` }) })

function print(title: string, lines: unknown[]): void {
  process.stdout.write(`\n== ${title}\n${lines.map((line) => (typeof line === "string" ? line : JSON.stringify(line))).join("\n")}\n`)
}

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ api: rawApi, getContainer }) => {
    const api = rawApi as unknown as Api

    it("sends a real order's SMS through Twilio test mode, records the delivery, and fails the invalid number at once", async () => {
      const container = getContainer()
      const db = container.resolve<OutboxConnection>(ContainerRegistrationKeys.PG_CONNECTION)
      const seeded = await seedStore(container)
      const admin = await adminSession(container)
      const store: Headers = { headers: { "x-publishable-api-key": seeded.publishableKeys.web } }
      const [profile] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
      const product = (
        await api.post(
          "/admin/products",
          {
            title: "Twilio test chair",
            status: "published",
            shipping_profile_id: profile!.id,
            options: [{ title: "Finish", values: ["Oak"] }],
            variants: [{ title: "Oak", manage_inventory: false, options: { Finish: "Oak" }, prices: [{ currency_code: "usd", amount: 100 }] }],
            sales_channels: [{ id: seeded.salesChannels.web }],
          },
          admin,
        )
      ).data.product

      async function order(email: string, phone: string): Promise<string> {
        let cart = (await api.post("/store/carts", { region_id: seeded.regionId, email }, store)).data.cart
        await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: product.variants[0].id, quantity: 1 }, store)
        cart = (await api.post(`/store/carts/${cart.id}`, { shipping_address: address("10001") }, store)).data.cart
        await api.post(`/store/carts/${cart.id}/shipping-methods`, { option_id: seeded.shippingOptionId }, store)
        const collection = (await api.post("/store/payment-collections", { cart_id: cart.id }, store)).data.payment_collection
        await api.post(`/store/payment-collections/${collection.id}/payment-sessions`, { provider_id: SYSTEM_PROVIDER_ID }, store)
        const orderId = (await api.post(`/store/carts/${cart.id}/complete`, {}, store)).data.order.id as string
        await eventQueueDrained(container)
        const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "order", fields: ["id", "customer_id"], filters: { id: orderId } })
        const placed = data[0] as { id: string; customer_id: string }
        // Sign the customer in as the Better Auth exchange leaves them, and opt in to texts.
        await container.resolve(Modules.CUSTOMER).updateCustomers(placed.customer_id, { metadata: { better_auth_user_id: USER_ID, better_auth_verified_phone: phone } })
        const identity = await container.resolve(Modules.AUTH).createAuthIdentities({
          provider_identities: [{ provider: "better-auth", entity_id: `${USER_ID}-${placed.customer_id}` }],
          app_metadata: { customer_id: placed.customer_id },
        })
        const { jwtSecret } = container.resolve("configModule").projectConfig.http
        const bearer = generateJwtToken(
          { actor_id: placed.customer_id, actor_type: "customer", auth_identity_id: identity.id, app_metadata: { customer_id: placed.customer_id } },
          { secret: jwtSecret, expiresIn: "1h" },
        )
        const opted = await api.post("/store/identity/notification-preferences", { sms: true }, { headers: { ...store.headers, authorization: `Bearer ${bearer}` } })
        expect(opted.data.preferences.sms.enabled).toBe(true)
        return placed.id
      }

      const ok = await order("twilio-ok@atelier.test", VALID)
      const bad = await order("twilio-bad@atelier.test", INVALID)

      const lines: string[] = []
      const logger = { info: (line: string) => void lines.push(line), warn: (line: string) => void lines.push(line) }
      const sms = providersFromEnv().sms
      expect(sms).toBeDefined()
      const summary = await dispatchDueNotifications({ ...dispatchDepsFor(container, { providers: { sms, email: double("email"), push: double("push") }, push: { tokensFor: async () => [] } }), logger })

      const rows = async () =>
        (
          await db.raw(
            `select n.subject_id, n.event, d.channel, d.status, d.reason, d.attempts, d.provider_message_id, d.last_error
             from medusa_infra.business_notification n join medusa_infra.business_notification_delivery d on d.notification_id = n.id
             where n.subject_id in (?, ?) order by n.subject_id = ? desc, d.channel`,
            [ok, bad, ok],
          )
        ).rows as { subject_id: string; event: string; channel: string; status: string; reason: string | null; provider_message_id: string | null; last_error: string | null }[]
      const after = await rows()
      print("outbox rows after dispatch", after.map((r) => ({ ...r, phone: maskPhone(r.subject_id === ok ? VALID : INVALID) })))
      const smsOk = after.find((r) => r.subject_id === ok && r.channel === "sms")!
      const smsBad = after.find((r) => r.subject_id === bad && r.channel === "sms")!
      expect(smsOk.status).toBe("sent")
      expect(smsOk.provider_message_id).toMatch(/^SM[0-9a-f]{32}$/)
      expect(smsBad).toMatchObject({ status: "failed", reason: "invalid_phone" })
      expect(smsBad.last_error ?? "").not.toContain(INVALID)

      // Twilio test mode makes no callback; sign one with the test token as Twilio would.
      const params = { MessageSid: smsOk.provider_message_id!, MessageStatus: "delivered", AccountSid: SID }
      const path = "/hooks/notifications/twilio/status"
      await api.post(path, new URLSearchParams(params).toString(), {
        headers: { "content-type": "application/x-www-form-urlencoded", "x-twilio-signature": twilioSignature(TOKEN, `${BASE}${path}`, params) },
      })
      const final = await rows()
      expect(final.find((r) => r.subject_id === ok && r.channel === "sms")!.status).toBe("delivered")

      print("dispatch summary", [summary])
      print("log lines", lines)
      print(
        "outbox rows",
        final.map((r) => ({ ...r, phone: maskPhone(r.subject_id === ok ? VALID : INVALID) })),
      )
    })
  },
})

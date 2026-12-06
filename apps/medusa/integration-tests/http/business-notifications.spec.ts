// Transactional notifications end to end, on a real Medusa and a throwaway
// Postgres database (medusaIntegrationTestRunner): a committed checkout and
// real fulfilment workflows feed the outbox through the Postgres event bus;
// the dispatcher sends through controlled test doubles of Twilio, Resend and
// Expo (no provider is ever called); Twilio's webhooks are signed here with a
// generated auth token that is not a real credential.
//
// Covered: order accepted / dispatched / delivered from real workflows, the
// event-bus replay, rollback, multi-worker claim, crash recovery and lease
// fencing, duplicate and out-of-order status webhooks, STOP and START,
// consent revocation after enqueue, verification without consent, an invalid
// number, transient retry to the failure queue and requeue, and a channel
// with no provider failing closed. NOT VERIFIED here: delivery through a real
// Twilio, Resend or Expo sandbox (owner credentials needed).
import { createHmac, randomBytes } from "node:crypto"

import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules, generateJwtToken } from "@medusajs/framework/utils"

import { customerByBetterAuthUser, relayAppointmentEvents, type SchedulingEventRow, type SchedulingEventSource } from "../../src/modules/business-notifications/appointments"
import { dispatchDueNotifications, type DispatchDeps } from "../../src/modules/business-notifications/dispatcher"
import { enqueueNotification, type OutboxConnection } from "../../src/modules/business-notifications/outbox"
import { ProviderError, type ChannelProvider, type OutboundMessage, type ProviderSet } from "../../src/modules/business-notifications/providers"
import { dispatchDepsFor } from "../../src/modules/business-notifications/runtime"
import { twilioSignature } from "../../src/modules/business-notifications/twilio-webhooks"
import { SYSTEM_PROVIDER_ID } from "../../src/payment-providers"
import { seedStore, type SeedResult } from "../../src/scripts/seed"
import { address, adminSession, eventQueueDrained, refused, type Api, type Headers } from "../helpers"

jest.setTimeout(240 * 1000)

// medusa-config and the routes read these from the process environment.
const AUTH_TOKEN = randomBytes(16).toString("hex")
const BASE = "https://medusa.atelier.test"
const RESEND_SIGNING_BYTES = randomBytes(32)
const RESEND_SIGNING_KEY = `whsec_${RESEND_SIGNING_BYTES.toString("base64")}`
const RESEND_CALLBACK = "/hooks/notifications/resend"
process.env.RESEND_BUSINESS_WEBHOOK_SECRET = RESEND_SIGNING_KEY
process.env.BUSINESS_NOTIFICATION_CAPTURE_ENABLED = "true"
process.env.TWILIO_ACCOUNT_SID = "AC" + "0".repeat(32)
process.env.TWILIO_AUTH_TOKEN = AUTH_TOKEN
process.env.TWILIO_MESSAGING_SERVICE_SID = "MG" + "0".repeat(32)
process.env.TWILIO_WEBHOOK_BASE_URL = BASE

const PHONE = "+15558675309"
const USER_ID = "4242"
const TOKENS = ["ExponentPushToken[device-one]"]

type Sent = OutboundMessage & { channel: string }

/** Test doubles of the three providers: they record each send and can be told to fail. */
function doubles() {
  const sent: Sent[] = []
  const behaviour: Partial<Record<"sms" | "email" | "push", (message: OutboundMessage) => Promise<string>>> = {}
  const make = (channel: "sms" | "email" | "push"): ChannelProvider => ({
    channel,
    async send(message) {
      const id = behaviour[channel] ? await behaviour[channel]!(message) : `${channel === "sms" ? "SM" : channel}${randomBytes(16).toString("hex")}`
      sent.push({ ...message, channel })
      return { providerMessageId: id }
    },
  })
  const providers: ProviderSet = { sms: make("sms"), email: make("email"), push: make("push") }
  return { sent, behaviour, providers }
}

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ api: rawApi, getContainer }) => {
    const api = rawApi as unknown as Api
    let seeded: SeedResult
    let admin: Headers
    let store: Headers
    let db: OutboxConnection
    let variantId: string

    const deps = (providers: ProviderSet, workerId = "worker-a"): DispatchDeps => ({
      ...dispatchDepsFor(getContainer(), { providers, workerId, push: { tokensFor: async (id) => (id === USER_ID ? TOKENS : []) } }),
      random: () => 0.5,
    })

    const deliveries = async (subjectId: string) =>
      (
        await db.raw(
          `select n.event, n.occurrence_id, d.id, d.channel, d.status, d.reason, d.attempts, d.provider_message_id, d.last_error
           from medusa_infra.business_notification n join medusa_infra.business_notification_delivery d on d.notification_id = n.id
           where n.subject_id = ? order by n.created_at, d.channel`,
          [subjectId],
        )
      ).rows as { event: string; occurrence_id: string; id: string; channel: string; status: string; reason: string | null; attempts: number; provider_message_id: string | null; last_error: string | null }[]

    const statusOf = (rows: Awaited<ReturnType<typeof deliveries>>, event: string) =>
      Object.fromEntries(rows.filter((r) => r.event === event).map((r) => [r.channel, r.reason ? `${r.status}:${r.reason}` : r.status]))

    async function placeOrder(email = "guest@atelier.test"): Promise<{ id: string; customer_id: string; display_id: number; items: { id: string }[] }> {
      let cart = (await api.post("/store/carts", { region_id: seeded.regionId, email }, store)).data.cart
      await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: variantId, quantity: 1 }, store)
      cart = (await api.post(`/store/carts/${cart.id}`, { shipping_address: address("10001") }, store)).data.cart
      await api.post(`/store/carts/${cart.id}/shipping-methods`, { option_id: seeded.shippingOptionId }, store)
      const collection = (await api.post("/store/payment-collections", { cart_id: cart.id }, store)).data.payment_collection
      await api.post(`/store/payment-collections/${collection.id}/payment-sessions`, { provider_id: SYSTEM_PROVIDER_ID }, store)
      const completed = (await api.post(`/store/carts/${cart.id}/complete`, {}, store)).data
      expect(completed.type).toBe("order")
      // Medusa releases the workflow's events after it commits, so the
      // accepted occurrence shows up shortly after the response.
      await until(async () => (await deliveries(completed.order.id)).length > 0)
      const { data } = await getContainer().resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "order", fields: ["id", "customer_id", "display_id", "items.id"], filters: { id: completed.order.id } })
      return data[0] as never
    }

    async function until(check: () => Promise<boolean>, timeoutMs = 30_000): Promise<void> {
      const deadline = Date.now() + timeoutMs
      while (!(await check())) {
        if (Date.now() > deadline) throw new Error("timed out waiting for the outbox")
        await new Promise((resolve) => setTimeout(resolve, 200))
      }
      await eventQueueDrained(getContainer())
    }

    /** Signs in the order's customer the way the Better Auth exchange leaves it: metadata from the token, and a Medusa JWT. */
    async function signIn(customerId: string, phone: string | undefined): Promise<Headers> {
      const container = getContainer()
      await container.resolve(Modules.CUSTOMER).updateCustomers(customerId, {
        metadata: { better_auth_user_id: USER_ID, better_auth_verified_phone: phone ?? "" },
      })
      const identity = await container.resolve(Modules.AUTH).createAuthIdentities({
        provider_identities: [{ provider: "better-auth", entity_id: `${USER_ID}-${customerId}` }],
        app_metadata: { customer_id: customerId },
      })
      const { jwtSecret } = container.resolve("configModule").projectConfig.http
      const token = generateJwtToken(
        { actor_id: customerId, actor_type: "customer", auth_identity_id: identity.id, app_metadata: { customer_id: customerId } },
        { secret: jwtSecret, expiresIn: "1h" },
      )
      return { headers: { ...store.headers, authorization: `Bearer ${token}` } }
    }

    const twilioPost = (path: string, params: Record<string, string>, signature = twilioSignature(AUTH_TOKEN, `${BASE}${path}`, params)) =>
      api.post(path, new URLSearchParams(params).toString(), { headers: { "content-type": "application/x-www-form-urlencoded", "x-twilio-signature": signature } })

    beforeEach(async () => {
      const container = getContainer()
      db = container.resolve<OutboxConnection>(ContainerRegistrationKeys.PG_CONNECTION)
      // The runner empties Medusa's own tables between tests, not this schema.
      await db.raw(
        `truncate medusa_infra.business_notification, medusa_infra.business_notification_delivery, medusa_infra.business_notification_attempt,
         medusa_infra.business_notification_preference, medusa_infra.business_notification_sms_stop, medusa_infra.business_notification_webhook_event, medusa_infra.business_notification_resend_receipt`,
      )
      seeded = await seedStore(container)
      admin = await adminSession(container)
      store = { headers: { "x-publishable-api-key": seeded.publishableKeys.web } }
      const [profile] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
      const product = (
        await api.post(
          "/admin/products",
          {
            title: "Notice chair",
            status: "published",
            shipping_profile_id: profile!.id,
            options: [{ title: "Finish", values: ["Oak"] }],
            variants: [{ title: "Oak", manage_inventory: false, options: { Finish: "Oak" }, prices: [{ currency_code: "usd", amount: 100 }] }],
            sales_channels: [{ id: seeded.salesChannels.web }],
          },
          admin,
        )
      ).data.product
      variantId = product.variants[0].id
    })

    it("verifies signed raw Resend outcomes, retrieves early receipts, and refuses to retry suppression", async () => {
      expect((await api.get("/admin/notifications/health", admin)).data.resendReceipts).toBe("not_observed")
      const order = await placeOrder()
      const emailId = "12345678-1234-1234-1234-123456789abc"
      const { providers, behaviour } = doubles()
      const post = (kind: string, eventId: string, deliveryId: string, tamper = false) => {
        const body = JSON.stringify({ type: kind, data: { email_id: emailId, tags: { starter_delivery: deliveryId }, to: ["private@atelier.test"] } })
        const timestamp = String(Math.floor(Date.now() / 1000))
        const sig = createHmac("sha256", RESEND_SIGNING_BYTES).update(`${eventId}.${timestamp}.${body}`).digest("base64")
        // Send bytes so Axios does not trim the deliberately changed JSON string.
        const rawBody = Buffer.from(tamper ? body + " " : body, "utf8")
        return api.post(RESEND_CALLBACK, rawBody, { headers: {
          "content-type": "application/json", "svix-id": eventId, "svix-timestamp": timestamp, "svix-signature": `v1,${sig}`,
        } })
      }
      behaviour.email = async (message) => {
        // Arrives while this row is leased and the provider id is not yet in the database.
        const verified = await post("email.delivered", "msg_delivered1", message.deliveryId)
        expect(verified.status).toBe(204)
        return emailId
      }
      await dispatchDueNotifications(deps(providers))
      let row = (await deliveries(order.id)).find((item) => item.channel === "email")!
      expect(row.status).toBe("delivered")
      await expect(post("email.complained", "msg_complained1", row.id, true)).rejects.toMatchObject({ response: { status: 401 } })
      expect((await post("email.complained", "msg_complained1", row.id)).status).toBe(204)
      expect((await post("email.complained", "msg_complained1", row.id)).status).toBe(204)
      expect((await post("email.delivered", "msg_delivered2", row.id)).status).toBe(204)
      row = (await deliveries(order.id)).find((item) => item.channel === "email")!
      expect(row).toMatchObject({ status: "failed", reason: "resend_complained" })
      await expect(api.post(`/admin/notifications/failures/${row.id}/retry`, {}, admin)).rejects.toMatchObject({ response: { status: 404 } })
      const inbox = (await db.raw("select * from medusa_infra.business_notification_resend_receipt")).rows
      expect(inbox).toHaveLength(2)
      expect(JSON.stringify(inbox)).not.toContain("private@atelier.test")
      const health = await api.get("/admin/notifications/health", admin)
      expect(health.data.resendReceipts).toBe("observed")
      expect(health).toHaveProperty(["headers", "cache-control"], "private, no-store")
      expect(JSON.stringify(health.data)).not.toContain(emailId)
    })

    it("notifies a committed guest order once by email, however often the event is replayed", async () => {
      const order = await placeOrder()
      let rows = await deliveries(order.id)
      expect(statusOf(rows, "order_accepted")).toEqual({ email: "pending", push: "pending", sms: "pending" })
      // The outbox holds no contact details.
      const [stored] = (await db.raw("select * from medusa_infra.business_notification where subject_id = ?", [order.id])).rows
      expect(JSON.stringify(stored)).not.toMatch(/guest@|\+1555/)

      const { sent, providers } = doubles()
      const first = await dispatchDueNotifications(deps(providers))
      expect(first).toMatchObject({ claimed: 3, sent: 1, suppressed: 2, failed: 0 })
      expect(sent.map((m) => [m.channel, m.to])).toEqual([["email", "guest@atelier.test"]])
      expect(sent[0]!.text).toContain(`Your order #${order.display_id}`)
      rows = await deliveries(order.id)
      expect(statusOf(rows, "order_accepted")).toEqual({ email: "sent", push: "suppressed:no_push_token", sms: "suppressed:no_sms_consent" })

      // The event bus delivers at least once: the same event again is the same occurrence.
      await getContainer().resolve(Modules.EVENT_BUS).emit({ name: "order.placed", data: { id: order.id } })
      await new Promise((resolve) => setTimeout(resolve, 1000))
      await eventQueueDrained(getContainer())
      expect(await dispatchDueNotifications(deps(providers))).toMatchObject({ claimed: 0 })
      expect((await deliveries(order.id)).length).toBe(3)
      expect(sent).toHaveLength(1)
    })

    it("leaves nothing behind when the producer's transaction rolls back", async () => {
      const order = await placeOrder()
      const knex = db as unknown as { transaction<T>(fn: (trx: OutboxConnection) => Promise<T>): Promise<T> }
      await expect(
        knex.transaction(async (trx) => {
          await enqueueNotification(trx, { event: "delivered", subjectId: order.id, occurrenceId: "ful_rolled_back" })
          throw new Error("producer failed")
        }),
      ).rejects.toThrow("producer failed")
      expect((await deliveries(order.id)).filter((r) => r.occurrence_id === "ful_rolled_back")).toEqual([])
      // Committed, the same call is one notification however many producers race.
      const results = await Promise.all(Array.from({ length: 8 }, () => enqueueNotification(db, { event: "delivered", subjectId: order.id, occurrenceId: "ful_once" })))
      expect(results.filter((r) => r.created)).toHaveLength(1)
      expect(new Set(results.map((r) => r.id)).size).toBe(1)
    })

    it("routes dispatched and delivered from real fulfilment workflows to a consenting customer on every channel", async () => {
      const order = await placeOrder("ada@atelier.test")
      const customer = await signIn(order.customer_id, PHONE)

      // Verification is not consent: SMS stays off until the customer opts in.
      expect((await api.get("/store/identity/notification-preferences", customer)).data.preferences).toEqual({
        email: true,
        push: true,
        sms: { enabled: false, phone: "+1*******309", verified: true, stopped: false },
      })
      expect((await api.post("/store/identity/notification-preferences", { sms: true }, customer)).data.preferences.sms.enabled).toBe(true)
      expect((await refused(api.post("/store/identity/notification-preferences", { sms: "yes" }, customer))).status).toBe(400)

      const lineId = order.items[0]!.id
      const fulfilled = (await api.post(`/admin/orders/${order.id}/fulfillments?fields=*fulfillments`, { location_id: seeded.stockLocationId, items: [{ id: lineId, quantity: 1 }] }, admin)).data.order
      const fulfillmentId = fulfilled.fulfillments[0].id as string
      await api.post(`/admin/orders/${order.id}/fulfillments/${fulfillmentId}/shipments`, { items: [{ id: lineId, quantity: 1 }] }, admin)
      await api.post(`/admin/orders/${order.id}/fulfillments/${fulfillmentId}/mark-as-delivered`, {}, admin)
      await until(async () => (await deliveries(order.id)).some((r) => r.event === "delivered"))

      const { sent, providers } = doubles()
      await dispatchDueNotifications(deps(providers))
      const rows = await deliveries(order.id)
      // A shipping (not pickup) fulfilment: no "ready for pickup".
      expect([...new Set(rows.map((r) => r.event))].sort()).toEqual(["delivered", "order_accepted", "out_for_delivery"])
      expect(rows.filter((r) => r.event !== "order_accepted").every((r) => r.occurrence_id === fulfillmentId)).toBe(true)
      for (const event of ["order_accepted", "out_for_delivery", "delivered"]) expect(statusOf(rows, event)).toEqual({ email: "sent", push: "sent", sms: "sent" })
      expect(sent.filter((m) => m.channel === "sms").map((m) => m.to)).toEqual([PHONE, PHONE, PHONE])
      expect(sent.filter((m) => m.channel === "push").every((m) => JSON.stringify(m.to) === JSON.stringify(TOKENS))).toBe(true)
      expect(sent.find((m) => m.channel === "sms")!.text).toMatch(/Reply STOP to opt out\.$/)
    })

    it("gives every delivery to exactly one of several concurrent workers", async () => {
      const order = await placeOrder()
      for (let i = 0; i < 15; i++) await enqueueNotification(db, { event: "delivered", subjectId: order.id, occurrenceId: `ful_${i}`, channels: ["email"] })
      const { sent, behaviour, providers } = doubles()
      behaviour.email = async () => {
        await new Promise((resolve) => setTimeout(resolve, 15))
        return `email_${randomBytes(6).toString("hex")}`
      }
      const results = await Promise.all(["w1", "w2", "w3", "w4"].map((w) => dispatchDueNotifications(deps(providers, w), 5)))
      const more = await dispatchDueNotifications(deps(providers, "w5"), 50)
      const claimed = results.reduce((n, r) => n + r.claimed, 0) + more.claimed
      // 15 emails, plus the order's own accepted email, SMS and push (no consent, no token).
      expect(claimed).toBe(18)
      const ids = sent.map((m) => m.deliveryId)
      expect(new Set(ids).size).toBe(ids.length)
      expect(ids).toHaveLength(16)
    })

    it("recovers a delivery whose worker died, and fences a worker that lost its lease", async () => {
      const order = await placeOrder()
      const [email] = (await deliveries(order.id)).filter((r) => r.channel === "email")
      // Worker "dead" claimed it and crashed: its lease has expired.
      await db.raw(
        "update medusa_infra.business_notification_delivery set status = 'sending', lease_owner = 'dead', lease_expires_at = now() - interval '1 second', attempts = 1 where id = ?",
        [email!.id],
      )
      await db.raw("update medusa_infra.business_notification_delivery set status = 'suppressed' where id <> ?", [email!.id])
      const { sent, providers } = doubles()
      expect(await dispatchDueNotifications(deps(providers, "rescuer"))).toMatchObject({ claimed: 1, sent: 1 })
      expect(sent.map((m) => m.deliveryId)).toEqual([email!.id])
      const [row] = (await deliveries(order.id)).filter((r) => r.channel === "email")
      expect([row!.status, row!.attempts]).toEqual(["sent", 2])

      // A stalled worker whose lease another worker took over cannot write its outcome.
      await enqueueNotification(db, { event: "delivered", subjectId: order.id, occurrenceId: "ful_fenced", channels: ["email"] })
      const stalled = doubles()
      stalled.behaviour.email = async (message) => {
        await db.raw("update medusa_infra.business_notification_delivery set lease_owner = 'other' where id = ?", [message.deliveryId])
        return "email_stalled"
      }
      expect(await dispatchDueNotifications(deps(stalled.providers, "stalled"))).toMatchObject({ claimed: 1, lostLease: 1, sent: 0 })
      const fenced = (await deliveries(order.id)).find((r) => r.occurrence_id === "ful_fenced")!
      expect([fenced.status, fenced.provider_message_id]).toEqual(["sending", null])
      const outcomes = (await db.raw("select outcome from medusa_infra.business_notification_attempt where delivery_id = ?", [fenced.id])).rows
      expect(outcomes).toEqual([{ outcome: "lost_lease" }])
    })

    it("applies signed status callbacks once and in order, and refuses unsigned ones", async () => {
      const order = await placeOrder()
      const customer = await signIn(order.customer_id, PHONE)
      await api.post("/store/identity/notification-preferences", { sms: true }, customer)
      const sid = "SM" + randomBytes(16).toString("hex")
      const { providers, behaviour } = doubles()
      behaviour.sms = async () => sid
      await dispatchDueNotifications(deps(providers))
      const sms = () => deliveries(order.id).then((rows) => rows.find((r) => r.channel === "sms")!)
      expect((await sms()).status).toBe("sent")

      const path = "/hooks/notifications/twilio/status"
      const delivered = { MessageSid: sid, MessageStatus: "delivered", AccountSid: process.env.TWILIO_ACCOUNT_SID! }
      expect((await refused(twilioPost(path, delivered, "bad-signature"))).status).toBe(403)
      expect((await refused(twilioPost(path, delivered, twilioSignature("another-token", `${BASE}${path}`, delivered)))).status).toBe(403)
      expect((await sms()).status).toBe("sent")

      expect((await twilioPost(path, delivered)).data).toEqual({ result: "applied" })
      expect((await twilioPost(path, delivered)).data).toEqual({ result: "duplicate" })
      // A late "sent" arrives after "delivered": recorded, but nothing moves back.
      expect((await twilioPost(path, { ...delivered, MessageStatus: "sent" })).data).toEqual({ result: "applied" })
      expect((await sms()).status).toBe("delivered")
      expect((await twilioPost(path, { ...delivered, MessageSid: "SM" + "f".repeat(32) })).data).toEqual({ result: "unknown_message" })

      // Without Twilio configured the hooks fail closed.
      const saved = process.env.TWILIO_AUTH_TOKEN
      delete process.env.TWILIO_AUTH_TOKEN
      try {
        expect((await refused(twilioPost(path, delivered))).status).toBe(503)
      } finally {
        process.env.TWILIO_AUTH_TOKEN = saved
      }
    })

    it("stops SMS after STOP, also for messages already queued, until START", async () => {
      const order = await placeOrder()
      const customer = await signIn(order.customer_id, PHONE)
      await api.post("/store/identity/notification-preferences", { sms: true }, customer)
      const inbound = "/hooks/notifications/twilio/inbound"
      const stop = { MessageSid: "SM" + randomBytes(16).toString("hex"), From: PHONE, To: "+15550001111", Body: "Stop" }
      const answer = await twilioPost(inbound, stop)
      expect(answer.data).toContain("<Response></Response>")
      await twilioPost(inbound, stop) // a replay changes nothing
      expect((await api.get("/store/identity/notification-preferences", customer)).data.preferences.sms).toMatchObject({ enabled: true, stopped: true })

      const { sent, providers } = doubles()
      await dispatchDueNotifications(deps(providers))
      expect(statusOf(await deliveries(order.id), "order_accepted").sms).toBe("suppressed:sms_stopped")
      expect(sent.filter((m) => m.channel === "sms")).toEqual([])

      await twilioPost(inbound, { ...stop, MessageSid: "SM" + randomBytes(16).toString("hex"), Body: "START" })
      await enqueueNotification(db, { event: "delivered", subjectId: order.id, occurrenceId: "ful_after_start", customerId: order.customer_id })
      await dispatchDueNotifications(deps(providers))
      expect(sent.filter((m) => m.channel === "sms").map((m) => m.to)).toEqual([PHONE])
    })

    it("re-checks consent at send time, so a revocation after enqueue stops the SMS", async () => {
      const order = await placeOrder()
      const customer = await signIn(order.customer_id, PHONE)
      await api.post("/store/identity/notification-preferences", { sms: true }, customer)
      await enqueueNotification(db, { event: "delivered", subjectId: order.id, occurrenceId: "ful_revoked", customerId: order.customer_id })
      await api.post("/store/identity/notification-preferences", { sms: false, push: false }, customer)
      const { sent, providers } = doubles()
      await dispatchDueNotifications(deps(providers))
      expect(statusOf(await deliveries(order.id), "delivered")).toEqual({ email: "sent", push: "suppressed:push_disabled", sms: "suppressed:no_sms_consent" })
      expect(sent.map((m) => m.channel)).toEqual(["email", "email"])

      // A number that is not verified cannot be opted in.
      const unverified = await signIn((await placeOrder("bo@atelier.test")).customer_id, undefined)
      const refusal = await refused(api.post("/store/identity/notification-preferences", { sms: true }, unverified))
      expect(refusal.data.message).toBe("Verify your phone number before turning on text messages.")
    })

    it("blocks SMS for no opt-in, STOP and an unverified number, and still sends email and push", async () => {
      const inbound = "/hooks/notifications/twilio/inbound"
      // No opt-in: a verified number alone.
      const noOptIn = await placeOrder("no-opt-in@atelier.test")
      await signIn(noOptIn.customer_id, PHONE)
      // STOP: opted in, then the phone sent STOP.
      const stopped = await placeOrder("stopped@atelier.test")
      await api.post("/store/identity/notification-preferences", { sms: true }, await signIn(stopped.customer_id, "+15558670001"))
      await twilioPost(inbound, { MessageSid: "SM" + randomBytes(16).toString("hex"), From: "+15558670001", To: "+15550001111", Body: "STOP" })
      // Unverified: opted in, then a later sign-in no longer carries a verified number.
      const unverified = await placeOrder("unverified@atelier.test")
      await api.post("/store/identity/notification-preferences", { sms: true }, await signIn(unverified.customer_id, "+15558670002"))
      await getContainer().resolve(Modules.CUSTOMER).updateCustomers(unverified.customer_id, { metadata: { better_auth_user_id: USER_ID, better_auth_verified_phone: "" } })

      const { sent, providers } = doubles()
      await dispatchDueNotifications(deps(providers))
      expect(statusOf(await deliveries(noOptIn.id), "order_accepted")).toEqual({ email: "sent", push: "sent", sms: "suppressed:no_sms_consent" })
      expect(statusOf(await deliveries(stopped.id), "order_accepted")).toEqual({ email: "sent", push: "sent", sms: "suppressed:sms_stopped" })
      expect(statusOf(await deliveries(unverified.id), "order_accepted")).toEqual({ email: "sent", push: "sent", sms: "suppressed:phone_unverified" })
      expect(sent.filter((m) => m.channel === "sms")).toEqual([])
    })

    it("skips SMS with one log line when Twilio is not configured, and still sends email and push", async () => {
      const order = await placeOrder("no-twilio@atelier.test")
      await api.post("/store/identity/notification-preferences", { sms: true }, await signIn(order.customer_id, PHONE))
      const { sent, providers } = doubles()
      const lines: string[] = []
      const logger = { info: (line: string) => void lines.push(line), warn: (line: string) => void lines.push(line) }
      await dispatchDueNotifications({ ...deps({ email: providers.email, push: providers.push }), logger })
      const rows = await deliveries(order.id)
      expect(statusOf(rows, "order_accepted")).toEqual({ email: "sent", push: "sent", sms: "suppressed:sms_not_configured" })
      expect(sent.map((m) => m.channel).sort()).toEqual(["email", "push"])
      expect(lines.map((line) => JSON.parse(line))).toEqual([
        { msg: "business-notifications: sms skipped", reason: "sms_not_configured", delivery_id: rows.find((r) => r.channel === "sms")!.id, event: "order_accepted" },
      ])
      expect(lines.join("\n")).not.toContain(PHONE)
    })

    it("fails an invalid number at once, retries transient errors into the failure queue, and requeues on request", async () => {
      const order = await placeOrder()
      const customer = await signIn(order.customer_id, PHONE)
      await api.post("/store/identity/notification-preferences", { sms: true, push: false }, customer)
      const { sent, behaviour, providers } = doubles()
      behaviour.sms = async () => {
        throw new ProviderError("invalid_phone", true, `twilio: The 'To' number ${PHONE} is not a valid phone number.`)
      }
      let attempts = 0
      behaviour.email = async () => {
        attempts++
        throw new ProviderError("resend_unavailable", false, "resend answered 503")
      }
      await dispatchDueNotifications({ ...deps(providers), maxAttempts: 3 })
      let rows = await deliveries(order.id)
      const sms = rows.find((r) => r.channel === "sms")!
      expect([sms.status, sms.reason, sms.attempts]).toEqual(["failed", "invalid_phone", 1])
      expect(sms.last_error).not.toContain("8675309")
      expect(statusOf(rows, "order_accepted").email).toBe("pending:resend_unavailable")

      // Not due yet: backoff holds it.
      expect(await dispatchDueNotifications({ ...deps(providers), maxAttempts: 3 })).toMatchObject({ claimed: 0 })
      for (let i = 0; i < 2; i++) {
        await db.raw("update medusa_infra.business_notification_delivery set next_attempt_at = now() where status = 'pending'")
        await dispatchDueNotifications({ ...deps(providers), maxAttempts: 3 })
      }
      rows = await deliveries(order.id)
      expect(statusOf(rows, "order_accepted").email).toBe("failed:attempts_exhausted")
      expect(attempts).toBe(3)
      expect(sent).toEqual([])

      expect((await refused(api.get("/admin/notifications/failures"))).status).toBe(401)
      expect((await refused(api.get("/admin/notifications/failures", customer))).status).toBe(401)
      const failures = (await api.get("/admin/notifications/failures", admin)).data.failures as { id: string; reason: string }[]
      expect(failures.map((f) => f.reason).sort()).toEqual(["attempts_exhausted", "invalid_phone"])
      expect(JSON.stringify(failures)).not.toMatch(/8675309|guest@/)
      const emailId = rows.find((r) => r.channel === "email")!.id
      delete behaviour.email
      await api.post(`/admin/notifications/failures/${emailId}/retry`, {}, admin)
      await dispatchDueNotifications(deps(providers))
      expect(sent.map((m) => m.deliveryId)).toEqual([emailId])
      expect((await refused(api.post(`/admin/notifications/failures/${emailId}/retry`, {}, admin))).status).toBe(404)
    })

    it("relays Payload's consultation events into the outbox once and sends them to the signed-in customer", async () => {
      const container = getContainer()
      const customer = await container.resolve(Modules.CUSTOMER).createCustomers({ email: "client@atelier.test", has_account: true, metadata: { better_auth_user_id: USER_ID } })
      const startsAt = "2027-03-15T14:00:00.000Z"
      const movedTo = "2027-03-16T15:30:00.000Z"
      // An in-memory stand-in for Payload's scheduling-events collection: it
      // answers the relay's undispatched query and records dispatchedAt.
      const rows: (SchedulingEventRow & { dispatchedAt?: string })[] = [
        { id: 1, occurrenceKey: "appointment.booked:41:1", type: "appointment.booked", slot: 41, customer: Number(USER_ID), startsAt },
        { id: 2, occurrenceKey: "appointment.moved:42:1", type: "appointment.moved", slot: 42, customer: Number(USER_ID), startsAt: movedTo, previousStartsAt: startsAt },
        { id: 3, occurrenceKey: "appointment.reopened:41:2", type: "appointment.reopened", slot: 41, customer: null, startsAt },
        { id: 4, occurrenceKey: "appointment.cancelled:42:2", type: "appointment.cancelled", slot: 42, customer: Number(USER_ID), startsAt: movedTo },
      ]
      let failStamp = true
      const source: SchedulingEventSource = {
        isConfigured: () => true,
        async find() {
          return { docs: rows.filter((row) => row.dispatchedAt === undefined) }
        },
        async update(_collection, id, data) {
          // The first stamp of row 2 fails after its enqueue committed: the next run must not notify twice.
          if (id === 2 && failStamp) {
            failStamp = false
            throw new Error("Payload is unreachable")
          }
          rows.find((row) => row.id === id)!.dispatchedAt = String(data.dispatchedAt)
        },
      }
      const warnings: string[] = []
      const relay = () => relayAppointmentEvents({ source, db, customerFor: customerByBetterAuthUser(db), warn: (m) => warnings.push(m) })

      expect(await relay()).toEqual({ read: 4, enqueued: 3, skipped: 1, failed: 1 })
      expect(warnings).toHaveLength(1)
      expect(await relay()).toEqual({ read: 1, enqueued: 1, skipped: 0, failed: 0 })
      expect(await relay()).toEqual({ read: 0, enqueued: 0, skipped: 0, failed: 0 })

      const notifications = (
        await db.raw(`select event, subject_id, customer_id, context from medusa_infra.business_notification where subject_type = 'appointment' order by subject_id, event`)
      ).rows
      expect(notifications).toEqual([
        { event: "appointment_booked", subject_id: "consultation_41", customer_id: customer.id, context: { startsAt } },
        { event: "appointment_cancelled", subject_id: "consultation_42", customer_id: customer.id, context: { startsAt: movedTo } },
        { event: "appointment_moved", subject_id: "consultation_42", customer_id: customer.id, context: { startsAt: movedTo, previousStartsAt: startsAt } },
      ])

      // Email to the account's address and push to the signed-in user's
      // device; no SMS, because nobody opted in.
      const { sent, providers } = doubles()
      expect(await dispatchDueNotifications(deps(providers))).toMatchObject({ claimed: 9, sent: 6, suppressed: 3, failed: 0 })
      expect(sent.map((m) => [m.channel, m.subject]).sort()).toEqual(
        ["booked", "cancelled", "moved"].flatMap((what) => [["email", `ATELIER: Appointment ${what}`], ["push", `ATELIER: Appointment ${what}`]]).sort(),
      )
      expect(sent.filter((m) => m.channel === "email").every((m) => m.to === "client@atelier.test")).toBe(true)
      expect(sent.filter((m) => m.channel === "push").every((m) => JSON.stringify(m.to) === JSON.stringify(TOKENS))).toBe(true)
      expect(sent.find((m) => m.subject === "ATELIER: Appointment moved")!.text).toContain("Mar 16, 2027")
    })

    it("fails closed: an eligible message with no configured provider is queued as failed, never sent or dropped", async () => {
      const order = await placeOrder()
      const summary = await dispatchDueNotifications(deps({}))
      expect(summary).toMatchObject({ sent: 0, failed: 1 })
      expect(statusOf(await deliveries(order.id), "order_accepted").email).toBe("failed:provider_not_configured")

      // Staff can see why: Twilio is set for this suite, Resend and push are not.
      expect((await refused(api.get("/admin/notifications/health"))).status).toBe(401)
      const health = (await api.get("/admin/notifications/health", admin)).data
      expect(health).toMatchObject({ capture: true, dispatch: false, failed: 1 })
      expect(Object.fromEntries((health.channels as { channel: string; status: string }[]).map((c) => [c.channel, c.status]))).toEqual({
        sms: "configured",
        email: "unconfigured",
        push: "unconfigured",
      })
      expect(JSON.stringify(health)).not.toContain(AUTH_TOKEN)
    })
  },
})

import { readFileSync, readdirSync, statSync } from "node:fs"
import { join } from "node:path"

import type { ExpoPushMessage, ExpoPushTicket } from "expo-server-sdk" with { "resolution-mode": "import" }

import { appointmentNotificationEvent, relayAppointmentEvents, type SchedulingEventSource } from "../modules/business-notifications/appointments"
import { backoffSeconds, dispatchEnabled, MAX_ATTEMPTS } from "../modules/business-notifications/dispatcher"
import { channelEligibility, orderNotificationChannels, type ChannelEligibilityInput } from "../modules/business-notifications/events"
import { notificationHealth } from "../modules/business-notifications/health"
import { enqueueNotification, notificationCaptureEnabled } from "../modules/business-notifications/outbox"
import { fulfillmentNotificationEvent } from "../modules/business-notifications/producers"
import {
  expoPushProvider,
  ProviderError,
  providersFromEnv,
  readTwilioConfig,
  resendProvider,
  twilioProvider,
  type ExpoPushClient,
  type FetchLike,
  type ResendClient,
} from "../modules/business-notifications/providers"
import { maskEmail, maskPhone, redactText } from "../modules/business-notifications/redact"
import { renderMessage } from "../modules/business-notifications/templates"
import { inboundKeyword, twilioSignature, twilioStatusOutcome, validTwilioSignature } from "../modules/business-notifications/twilio-webhooks"
import { identityMetadata, identityMetadataIsStale, readVerifiedPhone } from "../identity/session"

const PHONE = "+15558675309"
const base: ChannelEligibilityInput = {
  verifiedPhone: PHONE,
  smsConsentPhone: PHONE,
  smsStopped: false,
  email: "ada@atelier.test",
  emailEnabled: true,
  pushTokens: ["ExponentPushToken[abc]"],
  pushEnabled: true,
}

/** A fetch test double that records each request and answers from a queue. */
function fakeFetch(...answers: { status: number; body: unknown }[]) {
  const calls: { url: string; headers: Record<string, string>; body: string }[] = []
  const impl: FetchLike = async (url, init) => {
    calls.push({ url, headers: init.headers, body: init.body })
    const answer = answers.shift() ?? { status: 500, body: {} }
    return { ok: answer.status >= 200 && answer.status < 300, status: answer.status, json: async () => answer.body }
  }
  return { impl, calls }
}

const message = { deliveryId: "bndl_1", subject: "ATELIER: Delivered", text: "Your order #7 has been delivered." }

describe("business notifications: flags", () => {
  it("leaves capture and dispatch off unless explicitly enabled", () => {
    expect(notificationCaptureEnabled({})).toBe(false)
    expect(notificationCaptureEnabled({ BUSINESS_NOTIFICATION_CAPTURE_ENABLED: "1" })).toBe(false)
    expect(notificationCaptureEnabled({ BUSINESS_NOTIFICATION_CAPTURE_ENABLED: "true" })).toBe(true)
    expect(dispatchEnabled({})).toBe(false)
    expect(dispatchEnabled({ BUSINESS_NOTIFICATION_DISPATCH_ENABLED: "true" })).toBe(true)
  })
})

describe("business notifications: consent policy", () => {
  it("sends SMS only to a verified number with current consent for that number and no STOP", () => {
    expect(orderNotificationChannels(base)).toEqual(["sms", "email", "push"])
    expect(channelEligibility("sms", { ...base, smsConsentPhone: undefined })).toEqual({ ok: false, reason: "no_sms_consent" })
    expect(channelEligibility("sms", { ...base, verifiedPhone: undefined })).toEqual({ ok: false, reason: "phone_unverified" })
    expect(channelEligibility("sms", { ...base, verifiedPhone: "+15550000000" })).toEqual({ ok: false, reason: "consent_phone_mismatch" })
    expect(channelEligibility("sms", { ...base, smsStopped: true })).toEqual({ ok: false, reason: "sms_stopped" })
  })

  it("treats verification as never being consent", () => {
    expect(channelEligibility("sms", { ...base, smsConsentPhone: undefined, verifiedPhone: PHONE }).ok).toBe(false)
  })

  it("honours email and push switches and missing addresses or tokens", () => {
    expect(channelEligibility("email", { ...base, emailEnabled: false })).toEqual({ ok: false, reason: "email_disabled" })
    expect(channelEligibility("email", { ...base, email: undefined })).toEqual({ ok: false, reason: "no_email" })
    expect(channelEligibility("push", { ...base, pushTokens: [] })).toEqual({ ok: false, reason: "no_push_token" })
    expect(channelEligibility("push", { ...base, pushEnabled: false })).toEqual({ ok: false, reason: "push_disabled" })
  })
})

describe("business notifications: occurrence key", () => {
  it("refuses an empty or free-text occurrence before touching the database, so distinct occurrences never collapse", async () => {
    const statements: string[] = []
    const db = { raw: async (sql: string) => (statements.push(sql), { rows: [{ id: "bnot_1", created: true }] }) }
    for (const occurrenceId of ["", " ", "a b", "x".repeat(129)]) {
      await expect(enqueueNotification(db, { event: "delivered", subjectId: "order_1", occurrenceId })).rejects.toThrow("short non-empty ids")
    }
    expect(statements).toEqual([])
    await enqueueNotification(db, { event: "delivered", subjectId: "order_1", occurrenceId: "ful_1" })
    // The key is the unique (event, subject_type, subject_id, occurrence_id) the insert conflicts on.
    expect(statements[0]).toContain("on conflict (event, subject_type, subject_id, occurrence_id) do nothing")
  })
})

describe("business notifications: fulfilment events", () => {
  it("maps Medusa fulfilment events to customer events by pickup or delivery", () => {
    expect(fulfillmentNotificationEvent("order.fulfillment_created", true)).toBe("ready_for_pickup")
    expect(fulfillmentNotificationEvent("order.fulfillment_created", false)).toBeUndefined()
    expect(fulfillmentNotificationEvent("shipment.created", false)).toBe("out_for_delivery")
    expect(fulfillmentNotificationEvent("shipment.created", true)).toBeUndefined()
    expect(fulfillmentNotificationEvent("delivery.created", false)).toBe("delivered")
    expect(fulfillmentNotificationEvent("order.updated", false)).toBeUndefined()
  })
})

describe("business notifications: retries", () => {
  it("backs off exponentially with bounded jitter and a one-hour cap", () => {
    expect(backoffSeconds(1, () => 0.5)).toBe(30)
    expect(backoffSeconds(2, () => 0.5)).toBe(60)
    expect(backoffSeconds(3, () => 0)).toBe(96)
    expect(backoffSeconds(3, () => 1)).toBe(144)
    expect(backoffSeconds(20, () => 0.5)).toBe(3600)
    expect(MAX_ATTEMPTS).toBeGreaterThan(1)
  })
})

describe("business notifications: redaction", () => {
  it("masks contact details and credentials in free text", () => {
    expect(maskPhone(PHONE)).toBe("+1*******309")
    expect(maskEmail("ada@atelier.test")).toBe("a***@atelier.test")
    const text = redactText("The 'To' number +1 555 867 5309 for ada@atelier.test via ExponentPushToken[xyz] with Basic QUM6c2VjcmV0 failed")
    expect(text).not.toMatch(/867|ada@|xyz|QUM6/)
    expect(text).toContain("***@atelier.test")
    expect(redactText("x".repeat(1000))).toHaveLength(300)
  })
})

describe("business notifications: templates", () => {
  it("renders generic, PII-free text with an SMS opt-out line", () => {
    const sms = renderMessage("out_for_delivery", "sms", { displayId: 12 }, { type: "order", id: "order_1" })
    expect(sms.text).toBe("ATELIER: Your order #12 has left us and is on its way to you. Reply STOP to opt out.")
    expect(sms.data).toEqual({ event: "out_for_delivery", orderId: "order_1" })
    const moved = renderMessage("appointment_moved", "push", { startsAt: "2027-01-05T15:00:00.000Z" }, { type: "appointment", id: "7" }, "UTC")
    expect(moved.text).toBe("Your appointment has moved to Jan 5, 2027, 3:00 PM.")
  })
})

describe("business notifications: Twilio", () => {
  it("computes Twilio's documented request signature", () => {
    // The example in Twilio's webhook security guide and twilio-node's validation tests.
    const params = { CallSid: "CA1234567890ABCDE", Caller: "+14158675309", Digits: "1234", From: "+14158675309", To: "+18005551212" }
    const url = "https://mycompany.com/myapp.php?foo=1&bar=2"
    expect(twilioSignature("12345", url, params)).toBe("RSOYDt4T1cUTdK1PDd93/VVr8B8=")
    expect(validTwilioSignature("12345", url, params, "RSOYDt4T1cUTdK1PDd93/VVr8B8=")).toBe(true)
    expect(validTwilioSignature("12345", url, { ...params, Digits: "9999" }, "RSOYDt4T1cUTdK1PDd93/VVr8B8=")).toBe(false)
    expect(validTwilioSignature("other", url, params, "RSOYDt4T1cUTdK1PDd93/VVr8B8=")).toBe(false)
    expect(validTwilioSignature("12345", url, params, undefined)).toBe(false)
  })

  it("reads opt-out and opt-in keywords as Twilio does", () => {
    for (const word of ["STOP", " stop ", "Unsubscribe", "cancel", "END", "quit", "STOPALL", "optout", "REVOKE", "Stop."]) expect(inboundKeyword(word)).toBe("stop")
    for (const word of ["START", "yes", "unstop"]) expect(inboundKeyword(word)).toBe("start")
    for (const word of ["please stop sending", "HELP", "", undefined]) expect(inboundKeyword(word)).toBeUndefined()
  })

  it("orders statuses so a late 'sent' never undoes 'delivered'", () => {
    expect(twilioStatusOutcome("queued")).toEqual({ status: "sent", rank: 1 })
    expect(twilioStatusOutcome("delivered")).toEqual({ status: "delivered", rank: 2 })
    expect(twilioStatusOutcome("undelivered")).toEqual({ status: "failed", rank: 2 })
    expect(twilioStatusOutcome("bogus")).toBeUndefined()
  })

  const config = { accountSid: "AC_test_account", authToken: "test-token", messagingServiceSid: "MG_test", webhookBaseUrl: "https://medusa.atelier.test" }

  it("sends through the Messages resource with a status callback", async () => {
    const fetch = fakeFetch({ status: 201, body: { sid: "SM" + "a".repeat(32), status: "queued" } })
    const result = await twilioProvider(config, fetch.impl).send({ ...message, to: PHONE })
    expect(result).toEqual({ providerMessageId: "SM" + "a".repeat(32) })
    expect(fetch.calls[0]!.url).toBe("https://api.twilio.com/2010-04-01/Accounts/AC_test_account/Messages.json")
    expect(fetch.calls[0]!.headers.Authorization).toBe(`Basic ${Buffer.from("AC_test_account:test-token").toString("base64")}`)
    const form = new URLSearchParams(fetch.calls[0]!.body)
    expect(Object.fromEntries(form)).toEqual({
      To: PHONE,
      Body: message.text,
      StatusCallback: "https://medusa.atelier.test/hooks/notifications/twilio/status",
      MessagingServiceSid: "MG_test",
    })
  })

  it("fails an invalid number and an unsubscribed number permanently, and retries throttling", async () => {
    const invalid = fakeFetch({ status: 400, body: { code: 21211, message: `The 'To' number ${PHONE} is not a valid phone number.` } })
    const error = await twilioProvider(config, invalid.impl).send({ ...message, to: PHONE }).catch((e: ProviderError) => e)
    expect(error).toBeInstanceOf(ProviderError)
    expect([(error as ProviderError).reason, (error as ProviderError).permanent]).toEqual(["invalid_phone", true])
    expect((error as ProviderError).message).not.toContain("8675309")

    const stopped = fakeFetch({ status: 400, body: { code: 21610, message: "Attempt to send to unsubscribed recipient" } })
    expect(await twilioProvider(config, stopped.impl).send({ ...message, to: PHONE }).catch((e: ProviderError) => [e.reason, e.permanent])).toEqual(["sms_stopped", true])

    const busy = fakeFetch({ status: 429, body: { code: 20429, message: "Too Many Requests" } })
    expect(await twilioProvider(config, busy.impl).send({ ...message, to: PHONE }).catch((e: ProviderError) => [e.reason, e.permanent])).toEqual(["twilio_unavailable", false])
  })
})

/** A Resend SDK client double: records each send and answers from a queue. */
function fakeResend(...answers: Awaited<ReturnType<ResendClient["emails"]["send"]>>[]) {
  const calls: Parameters<ResendClient["emails"]["send"]>[] = []
  const client: ResendClient = {
    emails: {
      send: async (...args) => {
        calls.push(args)
        return answers.shift() ?? { data: null, error: { name: "application_error", message: "no answer", statusCode: 500 } }
      },
    },
  }
  return { client, calls }
}

/** An expo-server-sdk client double: one chunk per call, tickets (or a thrown error) from a queue. */
function fakeExpo(...answers: (ExpoPushTicket[] | Error)[]) {
  const calls: ExpoPushMessage[][] = []
  const client: ExpoPushClient = {
    chunkPushNotifications: (messages) => [messages],
    sendPushNotificationsAsync: async (messages) => {
      calls.push(messages)
      const answer = answers.shift() ?? []
      if (answer instanceof Error) throw answer
      return answer
    },
  }
  return { client, calls }
}

describe("business notifications: Resend and Expo", () => {
  it("sends email through the Resend SDK with the delivery id as its idempotency key", async () => {
    const resend = fakeResend({ data: { id: "email_1" }, error: null })
    const result = await resendProvider({ apiKey: "re_test", from: "ATELIER <orders@atelier.test>" }, resend.client).send({ ...message, to: "ada@atelier.test" })
    expect(result).toEqual({ providerMessageId: "email_1" })
    const [payload, options] = resend.calls[0]!
    expect(payload).toEqual({ from: "ATELIER <orders@atelier.test>", to: ["ada@atelier.test"], subject: message.subject, text: message.text })
    expect(options.idempotencyKey).toBe("bndl_1")
    expect(options.signal).toBeInstanceOf(AbortSignal)
  })

  it("correlates the signed receipt without tagging recipient or order data", async () => {
    const resend = fakeResend({ data: { id: "email_1" }, error: null })
    await resendProvider({ apiKey: "re_test", from: "x@atelier.test", receiptsEnabled: true }, resend.client)
      .send({ ...message, to: "ada@atelier.test" })
    const [payload, options] = resend.calls[0]!
    expect(payload.tags).toEqual([{ name: "starter_delivery", value: message.deliveryId }])
    expect(options.idempotencyKey).toBe(message.deliveryId)
  })

  it("retries Resend outages and fails rejected credentials and bad addresses at once", async () => {
    const send = (answer: Awaited<ReturnType<ResendClient["emails"]["send"]>>) =>
      resendProvider({ apiKey: "re_test", from: "x@atelier.test" }, fakeResend(answer).client)
        .send({ ...message, to: "a@b.test" })
        .catch((e: ProviderError) => [e.reason, e.permanent])
    expect(await send({ data: null, error: { name: "application_error", message: "down", statusCode: 503 } })).toEqual(["resend_unavailable", false])
    expect(await send({ data: null, error: { name: "application_error", message: "Unable to fetch data.", statusCode: null } })).toEqual(["network_error", false])
    expect(await send({ data: null, error: { name: "rate_limit_exceeded", message: "slow down", statusCode: 429 } })).toEqual(["resend_unavailable", false])
    expect(await send({ data: null, error: { name: "invalid_api_key", message: "API key is invalid", statusCode: 403 } })).toEqual(["resend_credentials_rejected", true])
    expect(await send({ data: null, error: { name: "validation_error", message: "Invalid `to` field.", statusCode: 422 } })).toEqual(["invalid_email", true])
  })

  it("pushes to every valid token through expo-server-sdk and treats all-unregistered devices as permanent", async () => {
    const expo = fakeExpo([{ status: "ok", id: "t1" }, { status: "error", message: "gone", details: { error: "DeviceNotRegistered" } }])
    expect(await expoPushProvider({}, expo.client).send({ ...message, to: ["ExponentPushToken[a]", "ExponentPushToken[b]", "not-a-token"] })).toEqual({ providerMessageId: "t1" })
    expect(expo.calls[0]!.map((m) => m.to)).toEqual(["ExponentPushToken[a]", "ExponentPushToken[b]"])
    expect(expo.calls[0]![0]).toMatchObject({ title: message.subject, body: message.text, sound: "default" })

    const gone = fakeExpo([{ status: "error", message: "gone", details: { error: "DeviceNotRegistered" } }])
    expect(await expoPushProvider({ accessToken: "x" }, gone.client).send({ ...message, to: ["ExponentPushToken[a]"] }).catch((e: ProviderError) => [e.reason, e.permanent])).toEqual(["no_push_token", true])
    expect(await expoPushProvider({}, fakeExpo().client).send({ ...message, to: ["not-a-token"] }).catch((e: ProviderError) => [e.reason, e.permanent])).toEqual(["no_push_token", true])

    const throttled = fakeExpo(Object.assign(new Error("Too Many Requests"), { statusCode: 429 }))
    expect(await expoPushProvider({}, throttled.client).send({ ...message, to: ["ExponentPushToken[a]"] }).catch((e: ProviderError) => [e.reason, e.permanent])).toEqual(["expo_unavailable", false])
    const offline = fakeExpo(new Error("getaddrinfo ENOTFOUND exp.host"))
    expect(await expoPushProvider({}, offline.client).send({ ...message, to: ["ExponentPushToken[a]"] }).catch((e: ProviderError) => [e.reason, e.permanent])).toEqual(["network_error", false])
  })
})

describe("business notifications: configuration fails closed", () => {
  it("registers no provider whose settings are incomplete", () => {
    expect(providersFromEnv({})).toEqual({})
    expect(readTwilioConfig({ TWILIO_ACCOUNT_SID: "AC1", TWILIO_AUTH_TOKEN: "t", TWILIO_MESSAGING_SERVICE_SID: "MG1" })).toBeUndefined()
    expect(readTwilioConfig({ TWILIO_ACCOUNT_SID: "AC1", TWILIO_AUTH_TOKEN: "t", TWILIO_WEBHOOK_BASE_URL: "https://m.test" })).toBeUndefined()
    expect(readTwilioConfig({ TWILIO_ACCOUNT_SID: "AC1", TWILIO_AUTH_TOKEN: "t", TWILIO_FROM_NUMBER: PHONE, TWILIO_WEBHOOK_BASE_URL: "http://m.test" })).toBeUndefined()
    expect(Object.keys(providersFromEnv({ RESEND_API_KEY: "re_x" }))).toEqual([])
    expect(Object.keys(providersFromEnv({ EXPO_ACCESS_TOKEN: "x" }))).toEqual([])
    const all = providersFromEnv({
      TWILIO_ACCOUNT_SID: "AC1",
      TWILIO_AUTH_TOKEN: "t",
      TWILIO_FROM_NUMBER: PHONE,
      TWILIO_WEBHOOK_BASE_URL: "https://medusa.atelier.test/ignored-path",
      RESEND_API_KEY: "re_x",
      BUSINESS_NOTIFICATION_EMAIL_FROM: "orders@atelier.test",
      BUSINESS_NOTIFICATION_PUSH_ENABLED: "true",
    })
    expect(Object.keys(all).sort()).toEqual(["email", "push", "sms"])
  })

  it("reports each channel as configured, not configured or misconfigured, naming variables only", () => {
    const status = (env: NodeJS.ProcessEnv) => Object.fromEntries(notificationHealth(env).channels.map((c) => [c.channel, c.status]))
    expect(notificationHealth({})).toMatchObject({ capture: false, dispatch: false })
    expect(status({})).toEqual({ sms: "unconfigured", email: "unconfigured", push: "unconfigured" })
    expect(status({ TWILIO_ACCOUNT_SID: "AC1", RESEND_API_KEY: "re_secret_value", BUSINESS_NOTIFICATION_PUSH_ENABLED: "yes" })).toEqual({ sms: "invalid", email: "invalid", push: "invalid" })
    const halfTwilio = notificationHealth({ TWILIO_ACCOUNT_SID: "AC1", TWILIO_AUTH_TOKEN: "tok_secret_value" }).channels[0]!
    expect(halfTwilio.detail).toBe("Also set TWILIO_WEBHOOK_BASE_URL, TWILIO_MESSAGING_SERVICE_SID or TWILIO_FROM_NUMBER.")
    const plainHttp = { TWILIO_ACCOUNT_SID: "AC1", TWILIO_AUTH_TOKEN: "t", TWILIO_FROM_NUMBER: PHONE, TWILIO_WEBHOOK_BASE_URL: "http://m.test" }
    expect(notificationHealth(plainHttp).channels[0]).toMatchObject({ status: "invalid", detail: expect.stringMatching(/https origin/) })
    const all = notificationHealth({
      ...plainHttp,
      TWILIO_WEBHOOK_BASE_URL: "https://m.test",
      RESEND_API_KEY: "re_secret_value",
      BUSINESS_NOTIFICATION_EMAIL_FROM: "orders@atelier.test",
      BUSINESS_NOTIFICATION_PUSH_ENABLED: "true",
      BUSINESS_NOTIFICATION_DISPATCH_ENABLED: "true",
    })
    expect(all.dispatch).toBe(true)
    expect(all.channels.map((c) => c.status)).toEqual(["configured", "configured", "configured"])
    expect(JSON.stringify(notificationHealth({ ...plainHttp, RESEND_API_KEY: "re_secret_value" }))).not.toMatch(/secret_value|8675309|m\.test/)
  })

  it("keeps provider credentials out of every client package", () => {
    const root = join(__dirname, "../../../..")
    const names = /TWILIO_AUTH_TOKEN|TWILIO_ACCOUNT_SID|RESEND_API_KEY|EXPO_ACCESS_TOKEN|BUSINESS_NOTIFICATION_/
    const offenders: string[] = []
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        if (name === "node_modules" || name.startsWith(".")) continue
        const path = join(dir, name)
        if (statSync(path).isDirectory()) walk(path)
        else if (/\.(tsx?|jsx?|mjs)$/.test(name) && names.test(readFileSync(path, "utf8"))) offenders.push(path)
      }
    }
    for (const dir of ["apps/web/app", "apps/mobile/app", "packages/app", "packages/ui", "packages/commerce/src"]) {
      try {
        walk(join(root, dir))
      } catch (error) {
        if ((error as { code?: string }).code !== "ENOENT") throw error
      }
    }
    expect(offenders).toEqual([])
  })
})

describe("business notifications: verified phone from Better Auth", () => {
  it("copies only a verified E.164 number from the token, and clears it when no longer verified", () => {
    expect(readVerifiedPhone(PHONE, true)).toBe(PHONE)
    expect(readVerifiedPhone(PHONE, false)).toBeUndefined()
    expect(readVerifiedPhone("555-0100", true)).toBeUndefined()
    expect(identityMetadata(undefined, { sub: "7", verifiedPhone: PHONE })).toEqual({ better_auth_user_id: "7", better_auth_verified_phone: PHONE })
    expect(identityMetadata({ better_auth_verified_phone: PHONE }, { sub: "7" })).toEqual({ better_auth_user_id: "7", better_auth_verified_phone: "" })
    expect(identityMetadataIsStale({ better_auth_user_id: "7" }, { sub: "7", verifiedPhone: PHONE })).toBe(true)
    expect(identityMetadataIsStale({ better_auth_user_id: "7", better_auth_verified_phone: PHONE }, { sub: "7", verifiedPhone: PHONE })).toBe(false)
  })
})

describe("business notifications: appointment relay", () => {
  it("maps Payload transitions to customer messages, and tells nobody about a reopened time", () => {
    expect(appointmentNotificationEvent("appointment.booked")).toBe("appointment_booked")
    expect(appointmentNotificationEvent("appointment.moved")).toBe("appointment_moved")
    expect(appointmentNotificationEvent("appointment.cancelled")).toBe("appointment_cancelled")
    expect(appointmentNotificationEvent("appointment.reopened")).toBeUndefined()
    expect(appointmentNotificationEvent(7)).toBeUndefined()
  })

  it("reads nothing while Payload is not configured", async () => {
    const source: SchedulingEventSource = {
      isConfigured: () => false,
      find: async () => {
        throw new Error("must not be called")
      },
      update: async () => undefined,
    }
    const db = { raw: async () => ({ rows: [] }) }
    expect(await relayAppointmentEvents({ source, db, customerFor: async () => undefined, warn: () => undefined })).toEqual({ read: 0, enqueued: 0, skipped: 0, failed: 0 })
  })

  it("stamps a row only after its enqueue, and leaves a failed enqueue for the next run", async () => {
    const order: string[] = []
    const source: SchedulingEventSource = {
      isConfigured: () => true,
      find: async (_collection, options) => {
        expect(options).toMatchObject({ where: { dispatchedAt: { exists: false } }, sort: "createdAt" })
        return {
          docs: [
            { id: 1, occurrenceKey: "appointment.booked:5:1", type: "appointment.booked", slot: 5, customer: 9, startsAt: "2027-01-04T15:00:00.000Z" },
            { id: 2, occurrenceKey: "appointment.booked:6:1", type: "appointment.booked", slot: 6, customer: 9, startsAt: "2027-01-05T15:00:00.000Z" },
          ],
        }
      },
      update: async (_collection, id) => {
        order.push(`stamp:${id}`)
      },
    }
    const db = {
      raw: async (_sql: string, bindings?: readonly unknown[]) => {
        const subject = bindings?.[3]
        order.push(`enqueue:${String(subject)}`)
        if (subject === "consultation_6") throw new Error("connection reset")
        return { rows: [{ id: "bnot_1", created: true }] }
      },
    }
    const warnings: string[] = []
    const summary = await relayAppointmentEvents({ source, db, customerFor: async (user) => (user === "9" ? "cus_9" : undefined), warn: (m) => warnings.push(m) })
    expect(summary).toEqual({ read: 2, enqueued: 1, skipped: 0, failed: 1 })
    expect(order).toEqual(["enqueue:consultation_5", "stamp:1", "enqueue:consultation_6"])
    expect(warnings).toEqual(["business-notifications: scheduling event 2 was not relayed: connection reset"])
  })
})

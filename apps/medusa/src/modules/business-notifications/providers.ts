// Channel providers: Twilio Programmable Messaging (SMS) over its REST API
// with the platform fetch (the repo has no Twilio SDK), and Resend (email) and
// Expo push through the same SDKs Payload already uses for auth mail and
// Inbox pushes (packages/payload/src/auth/email.ts, src/inbox/push.ts). Server-only: every credential
// is read from the Medusa process environment (never a NEXT_PUBLIC_ or
// EXPO_PUBLIC_ name) and is never logged or stored.
//
// Fail closed: a channel whose settings are missing has no provider, and the
// dispatcher puts its deliveries in the failure queue instead of sending.
//
// - Twilio: https://www.twilio.com/docs/messaging/api/message-resource#create-a-message-resource
// - Resend: https://resend.com/docs/api-reference/emails/send-email and
//   https://resend.com/docs/dashboard/emails/idempotency-keys
// - Expo: https://docs.expo.dev/push-notifications/sending-notifications/ and
//   https://github.com/expo/expo-server-sdk-node
import type * as ExpoTypes from "expo-server-sdk" with { "resolution-mode": "import" }
import { Resend } from "resend"

import { resendWebhookSecret } from "./resend-webhooks"

import type { NotificationChannel } from "./events"
import { redactText } from "./redact"

export type OutboundMessage = {
  /** The delivery row's id; used as the provider idempotency key where one exists. */
  deliveryId: string
  /** E.164 number, email address, or Expo push tokens. */
  to: string | string[]
  subject: string
  text: string
  html?: string
  /** Push payload data; ids only. */
  data?: Record<string, string>
}

export type SendResult = { providerMessageId: string }

/**
 * A provider refusal. `permanent` errors go to the failure queue at once
 * (an invalid number, a rejected credential); the rest are retried with backoff.
 * `reason` is a short code stored on the delivery; `message` is redacted.
 */
export class ProviderError extends Error {
  readonly reason: string
  readonly permanent: boolean
  constructor(reason: string, permanent: boolean, message: string) {
    super(redactText(message))
    this.reason = reason
    this.permanent = permanent
    this.name = "ProviderError"
  }
}

export interface ChannelProvider {
  readonly channel: NotificationChannel
  send(message: OutboundMessage): Promise<SendResult>
}

export type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal; redirect?: "error" }) => Promise<{
  ok: boolean
  status: number
  json(): Promise<unknown>
}>

const TIMEOUT_MS = 10_000

async function post(fetchImpl: FetchLike, url: string, headers: Record<string, string>, body: string, provider: string) {
  try {
    const response = await fetchImpl(url, { method: "POST", headers, body, signal: AbortSignal.timeout(TIMEOUT_MS), redirect: "error" })
    const json = (await response.json().catch(() => ({}))) as Record<string, unknown>
    return { status: response.status, ok: response.ok, json }
  } catch (error) {
    throw new ProviderError("network_error", false, `${provider} unreachable: ${(error as Error).message}`)
  }
}

function httpError(provider: string, status: number, detail: string, permanentReason: string): ProviderError {
  if (status === 429 || status >= 500) return new ProviderError(`${provider}_unavailable`, false, `${provider} answered ${status}: ${detail}`)
  if (status === 401 || status === 403) return new ProviderError(`${provider}_credentials_rejected`, true, `${provider} answered ${status}: ${detail}`)
  return new ProviderError(permanentReason, true, `${provider} answered ${status}: ${detail}`)
}

// Twilio REST error codes that mean "never retry this number".
// https://www.twilio.com/docs/api/errors
const TWILIO_INVALID_NUMBER = new Set([21211, 21214, 21217, 21219, 21401, 21407, 21408, 21421, 21612, 21614])
const TWILIO_UNSUBSCRIBED = 21610

export type TwilioConfig = {
  accountSid: string
  authToken: string
  /** A Messaging Service (preferred: it handles sender pools and Advanced Opt-Out) or a From number. */
  messagingServiceSid?: string
  fromNumber?: string
  /** Public https origin of this Medusa server, for the status callback and signature checks. */
  webhookBaseUrl: string
}

export function twilioProvider(config: TwilioConfig, fetchImpl: FetchLike = fetch): ChannelProvider {
  const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(config.accountSid)}/Messages.json`
  const authorization = `Basic ${Buffer.from(`${config.accountSid}:${config.authToken}`).toString("base64")}`
  return {
    channel: "sms",
    async send(message) {
      if (typeof message.to !== "string") throw new ProviderError("invalid_recipient", true, "SMS needs one number")
      const form = new URLSearchParams({ To: message.to, Body: message.text, StatusCallback: `${config.webhookBaseUrl}${TWILIO_STATUS_PATH}` })
      if (config.messagingServiceSid) form.set("MessagingServiceSid", config.messagingServiceSid)
      else if (config.fromNumber) form.set("From", config.fromNumber)
      const { ok, status, json } = await post(
        fetchImpl,
        url,
        { Authorization: authorization, "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
        form.toString(),
        "twilio",
      )
      if (ok && typeof json.sid === "string") return { providerMessageId: json.sid }
      const code = typeof json.code === "number" ? json.code : undefined
      const detail = `${code ?? ""} ${String(json.message ?? "")}`.trim()
      if (code === TWILIO_UNSUBSCRIBED) throw new ProviderError("sms_stopped", true, `twilio: recipient unsubscribed (${detail})`)
      if (code !== undefined && TWILIO_INVALID_NUMBER.has(code)) throw new ProviderError("invalid_phone", true, `twilio: ${detail}`)
      throw httpError("twilio", status, detail, "twilio_rejected")
    },
  }
}

export type ResendConfig = { apiKey: string; from: string; receiptsEnabled?: boolean }

/** The part of the Resend SDK client used here (packages/payload/src/auth/email.ts uses the same SDK). */
export type ResendClient = {
  emails: {
    send(
      payload: { from: string; to: string[]; subject: string; text: string; html?: string; tags?: { name: string; value: string }[] },
      options: { idempotencyKey: string; signal?: AbortSignal },
    ): Promise<{ data: { id: string } | null; error: { name: string; message: string; statusCode: number | null } | null }>
  }
}

export function resendProvider(config: ResendConfig, client: ResendClient = new Resend(config.apiKey)): ChannelProvider {
  return {
    channel: "email",
    async send(message) {
      if (typeof message.to !== "string") throw new ProviderError("invalid_recipient", true, "Email needs one address")
      let answer: Awaited<ReturnType<ResendClient["emails"]["send"]>>
      try {
        answer = await client.emails.send(
          { from: config.from, to: [message.to], subject: message.subject, text: message.text, ...(message.html ? { html: message.html } : {}),
            ...(config.receiptsEnabled ? { tags: [{ name: "starter_delivery", value: message.deliveryId }] } : {}) },
          // A retried delivery is the same email to Resend for 24 hours.
          { idempotencyKey: message.deliveryId, signal: AbortSignal.timeout(TIMEOUT_MS) },
        )
      } catch (error) {
        throw new ProviderError("network_error", false, `resend unreachable: ${(error as Error).message}`)
      }
      if (answer.data && typeof answer.data.id === "string") return { providerMessageId: answer.data.id }
      const { name = "", message: text = "", statusCode = null } = answer.error ?? {}
      const detail = `${name} ${text}`.trim()
      // The SDK reports a failed fetch (and our timeout) as statusCode null.
      if (statusCode === null) throw new ProviderError("network_error", false, `resend unreachable: ${detail}`)
      if (name === "concurrent_idempotent_requests") throw new ProviderError("resend_unavailable", false, `resend: ${detail}`)
      if (statusCode === 422 && /email|to/i.test(detail)) throw new ProviderError("invalid_email", true, `resend: ${detail}`)
      throw httpError("resend", statusCode, detail, "resend_rejected")
    },
  }
}

export type ExpoConfig = { accessToken?: string }

/** The part of expo-server-sdk's client used here (packages/payload/src/inbox/push.ts uses the same SDK). */
export type ExpoPushClient = Pick<ExpoTypes.Expo, "chunkPushNotifications" | "sendPushNotificationsAsync">

// expo-server-sdk is ESM-only; this CommonJS app loads it with require(esm),
// as src/infra/postgres/pg-boss.ts does for pg-boss, and only when push is on.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const expoSdk = () => require("expo-server-sdk") as typeof ExpoTypes

export function expoPushProvider(config: ExpoConfig, client?: ExpoPushClient): ChannelProvider {
  let expo = client
  return {
    channel: "push",
    async send(message) {
      const sdk = expoSdk()
      expo ??= new sdk.Expo({ accessToken: config.accessToken })
      const tokens = (Array.isArray(message.to) ? message.to : [message.to]).filter((token) => sdk.Expo.isExpoPushToken(token)).slice(0, 100)
      if (tokens.length === 0) throw new ProviderError("no_push_token", true, "No push token")
      // No channelId: Android shows it on the app's default channel, which
      // always exists (the Inbox's "inbox" channel is for messages).
      const messages: ExpoTypes.ExpoPushMessage[] = tokens.map((to) => ({ to, title: message.subject, body: message.text, data: message.data ?? {}, sound: "default" }))
      const tickets: ExpoTypes.ExpoPushTicket[] = []
      try {
        // The SDK retries Expo's 429 itself before throwing.
        for (const chunk of expo.chunkPushNotifications(messages)) tickets.push(...(await expo.sendPushNotificationsAsync(chunk)))
      } catch (error) {
        const status = (error as { statusCode?: unknown }).statusCode
        const detail = (error as Error).message ?? String(error)
        if (typeof status === "number") throw httpError("expo", status, detail, "expo_rejected")
        throw new ProviderError("network_error", false, `expo unreachable: ${detail}`)
      }
      const sent = tickets.flatMap((t) => (t.status === "ok" ? [t.id] : []))
      if (sent.length > 0) return { providerMessageId: sent.join(",").slice(0, 500) }
      const errors = tickets.map((t) => (t.status === "error" ? (t.details?.error ?? "error") : t.status))
      if (errors.length > 0 && errors.every((e) => e === "DeviceNotRegistered")) {
        throw new ProviderError("no_push_token", true, "expo: every device is unregistered")
      }
      if (errors.includes("InvalidCredentials")) throw new ProviderError("expo_credentials_rejected", true, "expo: push credentials rejected")
      throw new ProviderError("expo_rejected", false, `expo: no ticket accepted (${errors.join(", ")})`)
    },
  }
}

export const TWILIO_STATUS_PATH = "/hooks/notifications/twilio/status"
export const TWILIO_INBOUND_PATH = "/hooks/notifications/twilio/inbound"

const clean = (value: string | undefined) => (typeof value === "string" && value.trim() !== "" ? value.trim() : undefined)

/** Twilio settings, or undefined when any required one is missing (fail closed). */
export function readTwilioConfig(env: NodeJS.ProcessEnv = process.env): TwilioConfig | undefined {
  const accountSid = clean(env.TWILIO_ACCOUNT_SID)
  const authToken = clean(env.TWILIO_AUTH_TOKEN)
  const messagingServiceSid = clean(env.TWILIO_MESSAGING_SERVICE_SID)
  const fromNumber = clean(env.TWILIO_FROM_NUMBER)
  const base = clean(env.TWILIO_WEBHOOK_BASE_URL)
  if (!accountSid || !authToken || !base || (!messagingServiceSid && !fromNumber)) return undefined
  let origin: string
  try {
    const url = new URL(base)
    const local = ["localhost", "127.0.0.1"].includes(url.hostname)
    if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) return undefined
    origin = url.origin
  } catch {
    return undefined
  }
  return { accountSid, authToken, messagingServiceSid, fromNumber, webhookBaseUrl: origin }
}

export function readResendConfig(env: NodeJS.ProcessEnv = process.env): ResendConfig | undefined {
  const apiKey = clean(env.RESEND_API_KEY)
  const from = clean(env.BUSINESS_NOTIFICATION_EMAIL_FROM)
  return apiKey && from ? { apiKey, from, ...(resendWebhookSecret(env.RESEND_BUSINESS_WEBHOOK_SECRET) ? { receiptsEnabled: true } : {}) } : undefined
}

/** Push has no required secret (EXPO_ACCESS_TOKEN only when the Expo project enforces push security), so it is opted in by name. */
export function readExpoConfig(env: NodeJS.ProcessEnv = process.env): ExpoConfig | undefined {
  if (env.BUSINESS_NOTIFICATION_PUSH_ENABLED !== "true") return undefined
  return { accessToken: clean(env.EXPO_ACCESS_TOKEN) }
}

export type ProviderSet = Partial<Record<NotificationChannel, ChannelProvider>>

/** The providers this environment can use. A missing one is a closed channel. */
export function providersFromEnv(env: NodeJS.ProcessEnv = process.env, fetchImpl?: FetchLike): ProviderSet {
  const twilio = readTwilioConfig(env)
  const resend = readResendConfig(env)
  const expo = readExpoConfig(env)
  return {
    ...(twilio ? { sms: twilioProvider(twilio, fetchImpl) } : {}),
    ...(resend ? { email: resendProvider(resend) } : {}),
    ...(expo ? { push: expoPushProvider(expo) } : {}),
  }
}

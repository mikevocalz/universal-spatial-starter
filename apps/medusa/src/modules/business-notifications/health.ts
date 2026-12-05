// Whether each notification channel can send, for staff: Medusa Admin's
// GET /admin/notifications/health and, through it, the Payload admin Health
// widget (packages/payload/src/admin/notification-health.ts). It reads the
// same config readers the dispatcher uses, so "configured" here means the
// worker has a provider for that channel. It names variables, never values.
import { dispatchEnabled } from "./dispatcher"
import type { NotificationChannel } from "./events"
import { notificationCaptureEnabled } from "./outbox"
import { readExpoConfig, readResendConfig, readTwilioConfig } from "./providers"

export type ChannelStatus = "configured" | "unconfigured" | "invalid"

export type ChannelHealth = {
  channel: NotificationChannel
  provider: "twilio" | "resend" | "expo"
  status: ChannelStatus
  /** What is set or what to set. Never holds a value. */
  detail: string
}

export type NotificationHealth = { capture: boolean; dispatch: boolean; channels: ChannelHealth[] }

const set = (env: NodeJS.ProcessEnv, name: string) => typeof env[name] === "string" && env[name]!.trim() !== ""
const unset = (env: NodeJS.ProcessEnv, names: string[]) => names.filter((name) => !set(env, name))

function twilioHealth(env: NodeJS.ProcessEnv): ChannelHealth {
  const names = ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_MESSAGING_SERVICE_SID", "TWILIO_FROM_NUMBER", "TWILIO_WEBHOOK_BASE_URL"]
  const health = (status: ChannelStatus, detail: string): ChannelHealth => ({ channel: "sms", provider: "twilio", status, detail })
  const config = readTwilioConfig(env)
  if (config) return health("configured", config.messagingServiceSid ? "Sends through a Messaging Service." : "Sends from TWILIO_FROM_NUMBER.")
  if (unset(env, names).length === names.length) {
    return health("unconfigured", "Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WEBHOOK_BASE_URL, and TWILIO_MESSAGING_SERVICE_SID or TWILIO_FROM_NUMBER.")
  }
  const missing = unset(env, ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_WEBHOOK_BASE_URL"])
  if (!set(env, "TWILIO_MESSAGING_SERVICE_SID") && !set(env, "TWILIO_FROM_NUMBER")) missing.push("TWILIO_MESSAGING_SERVICE_SID or TWILIO_FROM_NUMBER")
  if (missing.length > 0) return health("invalid", `Also set ${missing.join(", ")}.`)
  return health("invalid", "TWILIO_WEBHOOK_BASE_URL must be this server's https origin.")
}

function resendHealth(env: NodeJS.ProcessEnv): ChannelHealth {
  const health = (status: ChannelStatus, detail: string): ChannelHealth => ({ channel: "email", provider: "resend", status, detail })
  const config = readResendConfig(env)
  if (config) {
    const receipts = config.receiptsEnabled
      ? " Signed receipts enabled; delivery has not been checked."
      : set(env, "RESEND_BUSINESS_WEBHOOK_SECRET")
        ? " Receipts are off: check RESEND_BUSINESS_WEBHOOK_SECRET."
        : ""
    return health("configured", `Sends from BUSINESS_NOTIFICATION_EMAIL_FROM.${receipts}`)
  }
  const missing = unset(env, ["RESEND_API_KEY", "BUSINESS_NOTIFICATION_EMAIL_FROM"])
  return missing.length === 2 ? health("unconfigured", "Set RESEND_API_KEY and BUSINESS_NOTIFICATION_EMAIL_FROM.") : health("invalid", `Also set ${missing.join(", ")}.`)
}

function expoHealth(env: NodeJS.ProcessEnv): ChannelHealth {
  const health = (status: ChannelStatus, detail: string): ChannelHealth => ({ channel: "push", provider: "expo", status, detail })
  const config = readExpoConfig(env)
  if (config) return health("configured", config.accessToken ? "On, with an Expo access token." : "On, without an Expo access token.")
  if (set(env, "BUSINESS_NOTIFICATION_PUSH_ENABLED")) return health("invalid", "BUSINESS_NOTIFICATION_PUSH_ENABLED turns push on only when it is true.")
  return health("unconfigured", "Set BUSINESS_NOTIFICATION_PUSH_ENABLED=true to send pushes.")
}

export function notificationHealth(env: NodeJS.ProcessEnv = process.env): NotificationHealth {
  return { capture: notificationCaptureEnabled(env), dispatch: dispatchEnabled(env), channels: [twilioHealth(env), resendHealth(env), expoHealth(env)] }
}

// A customer's notification choices and SMS consent, and per-number STOP.
//
// Three separate facts decide SMS (./events.ts, channelEligibility):
// 1. verification: Better Auth verified the number (customer metadata
//    `better_auth_verified_phone`, written only by sign-in);
// 2. consent: the customer opted in to transactional SMS on that number here,
//    recorded with its time and source, and revocable;
// 3. STOP: the number has not replied STOP since (Twilio inbound webhook).
import { PREFERENCE_TABLE, SMS_STOP_TABLE, type OutboxConnection } from "./outbox"
import { isE164 } from "./twilio-webhooks"

export type NotificationPreferences = {
  emailEnabled: boolean
  pushEnabled: boolean
  /** The number consent covers, while consent is current. */
  smsConsentPhone: string | undefined
  smsConsentAt: string | undefined
}

const DEFAULTS: NotificationPreferences = { emailEnabled: true, pushEnabled: true, smsConsentPhone: undefined, smsConsentAt: undefined }

export async function readPreferences(db: OutboxConnection, customerId: string): Promise<NotificationPreferences> {
  const { rows } = await db.raw(
    `select email_enabled, push_enabled, sms_consent_phone, sms_consent_at, sms_consent_revoked_at from ${PREFERENCE_TABLE} where customer_id = ?`,
    [customerId],
  )
  const row = rows[0]
  if (!row) return { ...DEFAULTS }
  const current = row.sms_consent_phone && row.sms_consent_at && !row.sms_consent_revoked_at
  return {
    emailEnabled: row.email_enabled === true,
    pushEnabled: row.push_enabled === true,
    smsConsentPhone: current ? String(row.sms_consent_phone) : undefined,
    smsConsentAt: current ? new Date(row.sms_consent_at as string).toISOString() : undefined,
  }
}

export type PreferenceChange = {
  emailEnabled?: boolean
  pushEnabled?: boolean
  /** Grant consent for this verified number, or revoke it. */
  sms?: { consent: true; phone: string; source: string } | { consent: false }
}

/** Applies a change for one customer. Consent is only ever granted for a number the caller has checked is verified. */
export async function updatePreferences(db: OutboxConnection, customerId: string, change: PreferenceChange): Promise<NotificationPreferences> {
  if (change.sms?.consent === true && !isE164(change.sms.phone)) throw new Error("SMS consent needs an E.164 number")
  const consent = change.sms
  await db.raw(
    `insert into ${PREFERENCE_TABLE} as p (customer_id, email_enabled, push_enabled, sms_consent_phone, sms_consent_at, sms_consent_source)
     values (?, coalesce(?::boolean, true), coalesce(?::boolean, true), ?, case when ?::text is null then null else now() end, ?)
     on conflict (customer_id) do update set
       email_enabled = coalesce(?::boolean, p.email_enabled),
       push_enabled = coalesce(?::boolean, p.push_enabled),
       sms_consent_phone = case when ?::text = 'grant' then excluded.sms_consent_phone else p.sms_consent_phone end,
       sms_consent_at = case when ?::text = 'grant' then now() else p.sms_consent_at end,
       sms_consent_source = case when ?::text = 'grant' then excluded.sms_consent_source else p.sms_consent_source end,
       sms_consent_revoked_at = case when ?::text = 'grant' then null when ?::text = 'revoke' then now() else p.sms_consent_revoked_at end,
       updated_at = now()`,
    [
      customerId,
      change.emailEnabled ?? null,
      change.pushEnabled ?? null,
      consent?.consent ? consent.phone : null,
      consent?.consent ? consent.phone : null,
      consent?.consent ? consent.source.slice(0, 80) : null,
      change.emailEnabled ?? null,
      change.pushEnabled ?? null,
      consent?.consent ? "grant" : null,
      consent?.consent ? "grant" : null,
      consent?.consent ? "grant" : null,
      consent?.consent ? "grant" : null,
      consent ? (consent.consent ? "grant" : "revoke") : null,
    ],
  )
  return readPreferences(db, customerId)
}

/** Records STOP (stopped=true) or START (false) from a number. */
export async function setSmsStopped(db: OutboxConnection, phone: string, stopped: boolean): Promise<void> {
  if (!isE164(phone)) throw new Error("STOP needs an E.164 number")
  await db.raw(
    `insert into ${SMS_STOP_TABLE} (phone, stopped) values (?, ?)
     on conflict (phone) do update set stopped = excluded.stopped, changed_at = now()`,
    [phone, stopped],
  )
}

export async function isSmsStopped(db: OutboxConnection, phone: string | undefined): Promise<boolean> {
  if (!phone) return false
  const { rows } = await db.raw(`select stopped from ${SMS_STOP_TABLE} where phone = ?`, [phone])
  return rows[0]?.stopped === true
}

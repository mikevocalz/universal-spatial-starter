// Applying Twilio's status callbacks and inbound messages. Signature checks
// happen in the routes (src/api/hooks/notifications/twilio/*); these
// functions assume a verified request and are idempotent: each callback is
// recorded under a key, and a replay of the same key changes nothing.
import { DELIVERY_TABLE, SMS_STOP_TABLE, WEBHOOK_EVENT_TABLE, type OutboxConnection } from "./outbox"
import { inboundKeyword, isE164, twilioStatusOutcome } from "./twilio-webhooks"

const SID = /^(SM|MM)[0-9a-f]{32}$/i

export type StatusResult = "applied" | "duplicate" | "ignored" | "unknown_message"

/**
 * Moves the SMS delivery Twilio names forward: sent → delivered or failed.
 * A status that is not further along (a late "sent" after "delivered") is
 * recorded but changes nothing.
 */
export async function applyTwilioStatus(
  db: OutboxConnection,
  params: { MessageSid?: unknown; MessageStatus?: unknown; ErrorCode?: unknown },
): Promise<StatusResult> {
  const sid = params.MessageSid
  const outcome = twilioStatusOutcome(params.MessageStatus)
  if (typeof sid !== "string" || !SID.test(sid) || !outcome) return "ignored"
  const errorCode = typeof params.ErrorCode === "string" && /^\d{1,6}$/.test(params.ErrorCode) ? params.ErrorCode : undefined
  const { rows } = await db.raw(
    `with target as (
       select id, status from ${DELIVERY_TABLE} where channel = 'sms' and provider_message_id = ?
     ), fresh as (
       insert into ${WEBHOOK_EVENT_TABLE} (provider, event_key)
       select 'twilio-status', ? where exists (select 1 from target)
       on conflict do nothing
       returning event_key
     ), moved as (
       update ${DELIVERY_TABLE} d
       set status = ?, reason = coalesce(?, d.reason), updated_at = now()
       from target
       where d.id = target.id and exists (select 1 from fresh)
         and ?::int > (case d.status when 'delivered' then 2 when 'failed' then 2 when 'sent' then 1 else 0 end)
         and d.status in ('sent', 'sending')
       returning d.id
     )
     select (select count(*) from target)::int as target, (select count(*) from fresh)::int as fresh, (select count(*) from moved)::int as moved`,
    [sid, `${sid}:${String(params.MessageStatus)}`, outcome.status, errorCode ? `twilio_${errorCode}` : null, outcome.rank],
  )
  const row = rows[0] as { target: number; fresh: number; moved: number }
  if (!row.target) return "unknown_message"
  if (!row.fresh) return "duplicate"
  return "applied"
}

export type InboundResult = "stopped" | "started" | "duplicate" | "ignored"

/** STOP-family keywords stop SMS to the sender's number; START-family ones lift that. */
export async function applyTwilioInbound(db: OutboxConnection, params: { MessageSid?: unknown; From?: unknown; Body?: unknown }): Promise<InboundResult> {
  const keyword = inboundKeyword(params.Body)
  if (!keyword || !isE164(params.From) || typeof params.MessageSid !== "string" || !SID.test(params.MessageSid)) return "ignored"
  // One statement, so the replay record and the STOP commit together.
  const { rows } = await db.raw(
    `with fresh as (
       insert into ${WEBHOOK_EVENT_TABLE} (provider, event_key) values ('twilio-inbound', ?) on conflict do nothing returning event_key
     ), applied as (
       insert into ${SMS_STOP_TABLE} (phone, stopped) select ?, ? where exists (select 1 from fresh)
       on conflict (phone) do update set stopped = excluded.stopped, changed_at = now()
       returning phone
     )
     select (select count(*) from applied)::int as applied`,
    [params.MessageSid, params.From, keyword === "stop"],
  )
  if (!rows[0]?.applied) return "duplicate"
  return keyword === "stop" ? "stopped" : "started"
}

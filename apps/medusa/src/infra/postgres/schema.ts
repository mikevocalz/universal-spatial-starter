import type { Pool } from "pg"

import { withPoolClient } from "./checkout"
import { INFRA_SCHEMA } from "./config"
import {
  ATTEMPT_TABLE,
  DELIVERY_TABLE,
  NOTIFICATION_TABLE,
  PREFERENCE_TABLE,
  SMS_STOP_TABLE,
  RESEND_RECEIPT_TABLE,
  WEBHOOK_EVENT_TABLE,
} from "../../modules/business-notifications/outbox"

// Tables for the Postgres infrastructure modules, in their own schema so
// Medusa's `public` tables stay exactly what `medusa db:migrate` made.
// Versioned and forward-only: add a new entry, never edit a shipped one.
// pg-boss keeps its own tables in `medusa_jobs` and migrates them itself.
//
// Every table is logged (not UNLOGGED): the point of these modules is that
// workflow checkpoints, staged events and cache entries survive a restart.
const S = INFRA_SCHEMA
const N = {
  notification: NOTIFICATION_TABLE,
  delivery: DELIVERY_TABLE,
  attempt: ATTEMPT_TABLE,
  preference: PREFERENCE_TABLE,
  smsStop: SMS_STOP_TABLE,
  webhookEvent: WEBHOOK_EVENT_TABLE,
}
// Snapshot of the events accepted by version 2. Existing installs must get
// new events from a new migration, never a change to the old migration.
const EVENTS_V2 = [
  "order_accepted", "ready_for_pickup", "out_for_delivery", "delivered",
  "appointment_booked", "appointment_moved", "appointment_cancelled",
].map((event) => `'${event}'`).join(", ")

const BASE_MIGRATIONS: { version: number; name: string; sql: string }[] = [
  {
    version: 1,
    name: "initial",
    sql: `
      -- Live checkpoints of running workflow transactions. Medusa's Redis
      -- engine keeps these as Redis keys with a TTL (workflow-engine-redis
      -- dist/utils/workflow-orchestrator-storage.js, save()); finished ones
      -- are deleted, and long-term history stays in workflow_execution.
      -- text, as Redis stores it: jsonb rejects a NUL character, which an error message can hold.
      create table if not exists ${S}.workflow_checkpoint (
        key text primary key,
        data text not null,
        expires_at timestamptz,
        updated_at timestamptz not null default now()
      );
      create index if not exists workflow_checkpoint_expires_at_idx
        on ${S}.workflow_checkpoint (expires_at) where expires_at is not null;

      -- The 2-second save lease of the Redis engine (SET key:lock NX EX 2).
      create table if not exists ${S}.workflow_lease (
        key text primary key,
        owner uuid not null,
        expires_at timestamptz not null
      );

      -- Scheduled workflows (Medusa scheduled jobs): one row per job id.
      create table if not exists ${S}.workflow_schedule (
        job_id text primary key,
        options jsonb not null,
        remaining integer,
        updated_at timestamptz not null default now()
      );

      -- Events staged under an eventGroupId until the workflow that emitted
      -- them releases or clears the group (the Redis bus keeps a list).
      create table if not exists ${S}.event_group (
        group_id text not null,
        seq bigint generated always as identity,
        -- text, not jsonb: event data is user input, and jsonb rejects NUL characters.
        event text not null,
        expires_at timestamptz not null,
        primary key (group_id, seq)
      );
      create index if not exists event_group_expires_at_idx on ${S}.event_group (expires_at);

      -- Subscribers that already handled a job, so a retry runs only the ones
      -- that failed (the Redis bus keeps completedSubscriberIds on the job).
      create table if not exists ${S}.event_delivery (
        job_id uuid not null,
        subscriber_id text not null,
        delivered_at timestamptz not null default now(),
        primary key (job_id, subscriber_id)
      );
      create index if not exists event_delivery_delivered_at_idx on ${S}.event_delivery (delivered_at);

      -- NOTIFY payloads are capped at 8000 bytes; larger workflow
      -- notifications are stored here and the NOTIFY carries the id.
      create table if not exists ${S}.notification_payload (
        id uuid primary key default gen_random_uuid(),
        payload text not null,
        created_at timestamptz not null default now()
      );
      create index if not exists notification_payload_created_at_idx on ${S}.notification_payload (created_at);

      -- Medusa's key-value cache module (Modules.CACHE, ICacheService).
      create table if not exists ${S}.cache_entry (
        key text primary key,
        value text not null,
        expires_at timestamptz
      );
      create index if not exists cache_entry_expires_at_idx
        on ${S}.cache_entry (expires_at) where expires_at is not null;

      -- Entries of the Caching module's Postgres provider (Modules.CACHING).
      create table if not exists ${S}.caching_entry (
        key text primary key,
        data text not null,
        tags text[] not null default '{}',
        auto_invalidate boolean not null default true,
        expires_at timestamptz not null
      );
      create index if not exists caching_entry_tags_idx on ${S}.caching_entry using gin (tags);
      create index if not exists caching_entry_expires_at_idx on ${S}.caching_entry (expires_at);

      -- These tables take an insert and a delete per workflow save or cache
      -- write; vacuum them sooner than the 20% default.
      alter table ${S}.workflow_lease set (autovacuum_vacuum_scale_factor = 0.02);
      alter table ${S}.workflow_checkpoint set (autovacuum_vacuum_scale_factor = 0.02);
      alter table ${S}.event_delivery set (autovacuum_vacuum_scale_factor = 0.02);
      alter table ${S}.cache_entry set (autovacuum_vacuum_scale_factor = 0.02);
      alter table ${S}.caching_entry set (autovacuum_vacuum_scale_factor = 0.02);
    `,
  },
  {
    version: 2,
    name: "business_notification_outbox",
    sql: `
      -- The transactional notification outbox
      -- (src/modules/business-notifications/outbox.ts). A notification row is
      -- one occurrence of an event; it holds ids and template references, never
      -- an email address, phone number, token or message text.
      create table if not exists ${N.notification} (
        id text primary key,
        event text not null check (event in (${EVENTS_V2})),
        subject_type text not null check (subject_type in ('order', 'appointment')),
        subject_id text not null check (subject_id ~ '^[A-Za-z0-9_:.-]{1,128}$'),
        occurrence_id text not null check (occurrence_id ~ '^[A-Za-z0-9_:.-]{1,128}$'),
        customer_id text check (customer_id ~ '^cus_[A-Za-z0-9]{1,64}$'),
        context jsonb not null default '{}'::jsonb,
        created_at timestamptz not null default now(),
        unique (event, subject_type, subject_id, occurrence_id)
      );
      -- One row per notification and channel: the unit a worker claims.
      -- status: pending (due at next_attempt_at), sending (leased until
      -- lease_expires_at; an expired lease is reclaimed, which is the crash
      -- recovery), sent (provider accepted), delivered (provider confirmed),
      -- failed (the failure queue: permanent error or attempts exhausted),
      -- suppressed (consent or configuration said no; never sent).
      create table if not exists ${N.delivery} (
        id text primary key,
        notification_id text not null references ${N.notification} (id) on delete cascade,
        channel text not null check (channel in ('sms', 'email', 'push')),
        status text not null default 'pending'
          check (status in ('pending', 'sending', 'sent', 'delivered', 'failed', 'suppressed')),
        attempts integer not null default 0,
        next_attempt_at timestamptz not null default now(),
        lease_owner text,
        lease_expires_at timestamptz,
        provider_message_id text,
        reason text,
        last_error text,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        unique (notification_id, channel)
      );
      create index if not exists business_notification_delivery_due_idx
        on ${N.delivery} (next_attempt_at) where status = 'pending';
      create index if not exists business_notification_delivery_lease_idx
        on ${N.delivery} (lease_expires_at) where status = 'sending';
      create index if not exists business_notification_delivery_failed_idx
        on ${N.delivery} (updated_at) where status = 'failed';
      create unique index if not exists business_notification_delivery_provider_idx
        on ${N.delivery} (channel, provider_message_id) where provider_message_id is not null;
      -- Every provider call, for audit. Errors are redacted before they are stored.
      create table if not exists ${N.attempt} (
        id bigserial primary key,
        delivery_id text not null references ${N.delivery} (id) on delete cascade,
        attempt integer not null,
        worker text not null,
        outcome text not null check (outcome in ('sent', 'retry', 'failed', 'suppressed', 'lost_lease')),
        reason text,
        error text,
        provider_message_id text,
        started_at timestamptz not null,
        finished_at timestamptz not null default now()
      );
      create index if not exists business_notification_attempt_delivery_idx on ${N.attempt} (delivery_id);
      -- A customer's channel choices and SMS consent. Consent is tied to the
      -- number it was given for; Better Auth's phone verification is a
      -- separate fact, read from the auth identity at send time.
      create table if not exists ${N.preference} (
        customer_id text primary key check (customer_id ~ '^cus_[A-Za-z0-9]{1,64}$'),
        auth_identity_id text,
        email_enabled boolean not null default true,
        push_enabled boolean not null default true,
        sms_consent_phone text check (sms_consent_phone ~ '^[+][1-9][0-9]{6,14}$'),
        sms_consent_at timestamptz,
        sms_consent_revoked_at timestamptz,
        sms_consent_source text,
        updated_at timestamptz not null default now()
      );
      -- STOP is per number, as carriers apply it: it outlives any account.
      create table if not exists ${N.smsStop} (
        phone text primary key check (phone ~ '^[+][1-9][0-9]{6,14}$'),
        stopped boolean not null,
        changed_at timestamptz not null default now()
      );
      -- Webhooks already applied, so a replayed or duplicated callback is a no-op.
      create table if not exists ${N.webhookEvent} (
        provider text not null,
        event_key text not null,
        received_at timestamptz not null default now(),
        primary key (provider, event_key)
      );
      create index if not exists business_notification_webhook_event_received_idx on ${N.webhookEvent} (received_at);
    `,
  },
  {
    version: 3,
    name: "business_notification_resend_receipts",
    sql: `
      create table if not exists ${RESEND_RECEIPT_TABLE} (
        event_id text primary key,
        delivery_id text not null references ${N.delivery} (id) on delete cascade,
        provider_id text not null,
        outcome text not null check (outcome in ('delivered', 'resend_bounced', 'resend_complained', 'resend_suppressed')),
        unique (delivery_id, provider_id, outcome)
      );
    `,
  },
]

// Any constant works; it only has to be the same in every process.
const MIGRATION_LOCK = 7_301_013

export const MIGRATIONS = [
  ...BASE_MIGRATIONS,
  {
    // Version 3 is reserved for the independently submitted Resend receipt
    // migration. Keep both registrations when combining the PRs.
    version: 4,
    name: "business_notification_delivery_rescheduled",
    sql: `
      alter table ${N.notification} drop constraint business_notification_event_check;
      alter table ${N.notification} add constraint business_notification_event_check
        check (event in (${EVENTS_V2}, 'delivery_rescheduled'));
    `,
  },
]

/**
 * Applies the pending migrations in one transaction under a transaction-level
 * advisory lock, so several processes booting at once apply each version once.
 * A transaction-level lock (not a session lock) is what works through
 * PgBouncer's transaction mode.
 */
export async function migrateInfraSchema(pool: Pool): Promise<number[]> {
  return withPoolClient(pool, async (client) => {
    const applied: number[] = []
    try {
      await client.query("begin")
      await client.query("select pg_advisory_xact_lock($1)", [MIGRATION_LOCK])
      await client.query(`create schema if not exists ${S}`)
      await client.query(
        `create table if not exists ${S}.schema_version (version integer primary key, name text not null, applied_at timestamptz not null default now())`
      )
      const { rows } = await client.query<{ version: number }>(`select version from ${S}.schema_version`)
      const done = new Set(rows.map((row) => row.version))
      for (const migration of MIGRATIONS) {
        if (done.has(migration.version)) continue
        await client.query(migration.sql)
        await client.query(`insert into ${S}.schema_version (version, name) values ($1, $2)`, [
          migration.version,
          migration.name,
        ])
        applied.push(migration.version)
      }
      await client.query("commit")
      return applied
    } catch (error) {
      await client.query("rollback").catch(() => undefined)
      throw error
    }
  })
}

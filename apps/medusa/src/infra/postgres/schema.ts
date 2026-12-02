import type { Pool } from "pg"

import { withPoolClient } from "./checkout"
import { INFRA_SCHEMA } from "./config"
import { BUSINESS_ORDER_OCCURRENCE_TABLE } from "../../modules/business-notifications/outbox"

// Tables for the Postgres infrastructure modules, in their own schema so
// Medusa's `public` tables stay exactly what `medusa db:migrate` made.
// Versioned and forward-only: add a new entry, never edit a shipped one.
// pg-boss keeps its own tables in `medusa_jobs` and migrates them itself.
//
// Every table is logged (not UNLOGGED): the point of these modules is that
// workflow checkpoints, staged events and cache entries survive a restart.
const S = INFRA_SCHEMA

export const MIGRATIONS: { version: number; name: string; sql: string }[] = [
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
    name: "business_order_occurrence",
    sql: `
      -- Durable, contact-free handoff from commerce to the future
      -- preferences and delivery worker. An occurrence is not a send.
      create table if not exists ${BUSINESS_ORDER_OCCURRENCE_TABLE} (
        order_id text not null,
        event text not null,
        occurrence_id text not null,
        created_at timestamptz not null default now(),
        primary key (order_id, event, occurrence_id),
        constraint business_order_occurrence_order_id_valid check (order_id ~ '^order_[A-Za-z0-9_-]{1,128}$'),
        constraint business_order_occurrence_accepted_shape check (event = 'order_accepted' and occurrence_id = order_id)
      );
    `,
  },
]

// Any constant works; it only has to be the same in every process.
const MIGRATION_LOCK = 7_301_013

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

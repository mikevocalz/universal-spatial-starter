import { PgBoss } from "./pg-boss"
import type { Db } from "./pg-boss"
import { Pool } from "pg"
import type { PoolClient, QueryResultRow } from "pg"

import { withPoolClient } from "./checkout"
import { INFRA_SCHEMA, JOBS_SCHEMA, type ResolvedPgInfraConfig } from "./config"
import { PgListener } from "./listener"
import { migrateInfraSchema } from "./schema"

export type InfraLogger = {
  info(msg: string): void
  warn(msg: string): void
  error(msg: string, err?: unknown): void
  debug?(msg: string): void
}

const SWEEP_MS = 5 * 60_000
const SWEEP_LOCK = 7_301_014

/**
 * The Postgres resources one Medusa process shares between its
 * infrastructure modules: one bounded pool, one pg-boss instance over that
 * pool, and one LISTEN connection on the direct URL. Modules acquire it in
 * their loaders and release it on shutdown; the last release closes it.
 *
 * Connections per process: `poolMax` here, plus 1 for LISTEN, plus Medusa's
 * own knex pool (`projectConfig.databaseDriverOptions.pool`). See
 * docs/runbooks/medusa-postgres-infra.md for sizes against Neon's limits.
 */
export class PgInfra {
  private static readonly instances = new Map<string, PgInfra>()

  readonly pool: Pool
  /** Modules holding this instance, by registration key: a loader that runs twice holds once. */
  private readonly holders = new Set<string>()
  private ready_: Promise<void> | undefined
  private boss_: Promise<PgBoss> | undefined
  private listener_: PgListener | undefined
  private sweeper: NodeJS.Timeout | undefined
  private closing: Promise<void> | undefined

  private constructor(
    readonly config: ResolvedPgInfraConfig,
    private readonly logger: InfraLogger
  ) {
    this.pool = new Pool({
      connectionString: config.databaseUrl,
      max: config.poolMax,
      application_name: "medusa-infra",
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      keepAlive: true,
    })
    // An idle client that errors (server restart, Neon suspend) must not crash the process.
    this.pool.on("error", (error) => this.logger.warn(`[pg-infra] idle connection error: ${error.message}`))
  }

  static acquire(config: ResolvedPgInfraConfig, logger: InfraLogger, holder: string): PgInfra {
    let infra = PgInfra.instances.get(config.databaseUrl)
    if (!infra || infra.closing) {
      infra = new PgInfra(config, logger)
      PgInfra.instances.set(config.databaseUrl, infra)
    }
    infra.holders.add(holder)
    if (process.env.PG_INFRA_DEBUG) logger.info(`[pg-infra] acquire ${holder} -> ${[...infra.holders].join(",")}`)
    return infra
  }

  /** Creates or upgrades the medusa_infra schema once per process. */
  ready(): Promise<void> {
    this.ready_ ??= migrateInfraSchema(this.pool).then((applied) => {
      if (applied.length) this.logger.info(`[pg-infra] applied ${INFRA_SCHEMA} migrations ${applied.join(", ")}`)
    })
    // A failed attempt (database still starting) is retried on the next call.
    this.ready_.catch(() => {
      this.ready_ = undefined
    })
    return this.ready_
  }

  async query<R extends QueryResultRow = QueryResultRow>(text: string, values?: unknown[]): Promise<R[]> {
    await this.ready()
    const { rows } = await this.pool.query<R>(text, values)
    return rows
  }

  async transaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    await this.ready()
    return withPoolClient(this.pool, async (client) => {
      try {
        await client.query("begin")
        const result = await fn(client)
        await client.query("commit")
        return result
      } catch (error) {
        await client.query("rollback").catch(() => undefined)
        throw error
      }
    })
  }

  /** NOTIFY on the direct LISTEN connection (see PgListener.notify). */
  async notify(channel: string, payload: string): Promise<void> {
    await this.listener().notify(channel, payload)
  }

  listener(): PgListener {
    this.listener_ ??= new PgListener(this.config.directUrl, this.logger)
    return this.listener_
  }

  /**
   * pg-boss on this process's pool (its `db` adapter), so jobs share the
   * pool's upper bound instead of opening a second pool. Its tables live in
   * `medusa_jobs`, created and migrated by pg-boss itself on first start.
   */
  boss(): Promise<PgBoss> {
    this.boss_ ??= (async () => {
      await this.ready()
      const db: Db = {
        executeSql: (text: string, values?: unknown[]) => this.pool.query(text, values as unknown[]),
      }
      const boss = new PgBoss({
        db,
        schema: JOBS_SCHEMA,
        // Every instance may run maintenance; pg-boss coordinates it with
        // advisory locks, so several of them are safe (its README:
        // "Multi-master compatible").
        supervise: true,
        // pg-boss's own cron is not used: Medusa schedules run through
        // workflow-engine-postgres's self-rescheduling jobs instead, which
        // support Medusa's sub-minute `interval` schedules too.
        schedule: false,
        instanceName: process.env.MEDUSA_WORKER_MODE || "shared",
      })
      // While the database restarts every poll fails the same way; log each
      // distinct message at most once a minute.
      const lastLogged = new Map<string, number>()
      boss.on("error", (error: Error) => {
        const now = Date.now()
        if ((lastLogged.get(error.message) ?? 0) > now - 60_000) return
        lastLogged.set(error.message, now)
        this.logger.error(`[pg-infra] pg-boss: ${error.message}`, error)
      })
      await boss.start()
      return boss
    })()
    this.boss_.catch(() => {
      this.boss_ = undefined
    })
    return this.boss_
  }

  /**
   * Deletes expired rows of the medusa_infra tables every 5 minutes. Every
   * process starts it; a transaction-level try-lock lets one run at a time
   * across all of them, and each table is cleared in batches.
   */
  startSweeper(): void {
    if (this.sweeper) return
    const S = INFRA_SCHEMA
    const targets: [string, string][] = [
      ["workflow_checkpoint", "expires_at < now()"],
      ["workflow_lease", "expires_at < now()"],
      ["event_group", "expires_at < now()"],
      // pg-boss retries an event within hours; two days is ample.
      ["event_delivery", "delivered_at < now() - interval '2 days'"],
      ["notification_payload", "created_at < now() - interval '10 minutes'"],
      ["cache_entry", "expires_at < now()"],
      ["caching_entry", "expires_at < now()"],
    ]
    const sweep = async () => {
      try {
        await this.transaction(async (client) => {
          const { rows } = await client.query<{ ok: boolean }>("select pg_try_advisory_xact_lock($1) as ok", [SWEEP_LOCK])
          if (!rows[0]?.ok) return
          for (const [table, condition] of targets) {
            for (let i = 0; i < 100; i++) {
              const res = await client.query(
                `delete from ${S}.${table} where ctid in (select ctid from ${S}.${table} where ${condition} limit 5000)`
              )
              if ((res.rowCount ?? 0) < 5000) break
            }
          }
        })
      } catch (error) {
        this.logger.warn(`[pg-infra] sweep failed: ${(error as Error).message}`)
      }
    }
    this.sweeper = setInterval(() => void sweep(), SWEEP_MS)
    this.sweeper.unref()
  }

  async release(holder: string): Promise<void> {
    this.holders.delete(holder)
    if (process.env.PG_INFRA_DEBUG) this.logger.info(`[pg-infra] release ${holder} -> ${[...this.holders].join(",")}`)
    if (this.holders.size > 0) return
    this.closing ??= (async () => {
      if (PgInfra.instances.get(this.config.databaseUrl) === this) {
        PgInfra.instances.delete(this.config.databaseUrl)
      }
      if (this.sweeper) clearInterval(this.sweeper)
      const boss = await this.boss_?.catch(() => undefined)
      await boss?.stop({ graceful: true, close: false, timeout: 10_000 }).catch(() => undefined)
      await this.listener_?.close()
      await this.pool.end().catch(() => undefined)
    })()
    await this.closing
  }
}

import type { ICacheService } from "@medusajs/framework/types"

import { INFRA_SCHEMA } from "../../infra/postgres/config"
import type { PgInfra } from "../../infra/postgres/runtime"

const DEFAULT_TTL = 30 // seconds, as @medusajs/cache-inmemory

type Options = { ttl?: number }

/**
 * Medusa's key-value cache module (Modules.CACHE) on a Postgres table, so
 * every instance sees the same entries and an invalidation on one is an
 * invalidation on all. Implements ICacheService (@medusajs/types
 * dist/cache/service.d.ts) with the semantics of InMemoryCacheService
 * (@medusajs/cache-inmemory dist/services/inmemory-cache.js): a 30-second
 * default TTL, `ttl: 0` stores nothing, and a key containing `*` invalidates
 * every key it matches.
 */
export default class PostgresCacheService implements ICacheService {
  private readonly infra: PgInfra
  private readonly ttl: number

  __hooks = {
    onApplicationShutdown: async () => {
      await this.infra.release("cachePgInfra")
    },
  }

  constructor({ cachePgInfra }: { cachePgInfra: PgInfra }, options: Options = {}) {
    this.infra = cachePgInfra
    this.ttl = options.ttl ?? DEFAULT_TTL
  }

  async get<T>(key: string): Promise<T | null> {
    const [row] = await this.infra.query<{ value: string }>(
      `select value from ${INFRA_SCHEMA}.cache_entry where key = $1 and (expires_at is null or expires_at > now())`,
      [key]
    )
    return row ? (JSON.parse(row.value) as { v: T }).v : null
  }

  async set(key: string, data: unknown, ttl: number = this.ttl): Promise<void> {
    if (ttl === 0) return
    await this.infra.query(
      `insert into ${INFRA_SCHEMA}.cache_entry (key, value, expires_at) values ($1, $2, now() + make_interval(secs => $3))
       on conflict (key) do update set value = excluded.value, expires_at = excluded.expires_at`,
      // Wrapped so null, numbers and strings round-trip as themselves.
      [key, JSON.stringify({ v: data ?? null }), ttl]
    )
  }

  async invalidate(key: string): Promise<void> {
    if (key.includes("*")) {
      // InMemoryCacheService turns the first `*` into `.*`; LIKE does the same with `%`.
      const pattern = key.replace(/[\\%_]/g, (c) => `\\${c}`).replace("*", "%")
      await this.infra.query(`delete from ${INFRA_SCHEMA}.cache_entry where key like $1`, [pattern])
      return
    }
    await this.infra.query(`delete from ${INFRA_SCHEMA}.cache_entry where key = $1`, [key])
  }
}

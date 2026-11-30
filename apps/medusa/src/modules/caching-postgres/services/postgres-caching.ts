import type { ICachingProviderService, Logger } from "@medusajs/framework/types"

import { INFRA_SCHEMA } from "../../../infra/postgres/config"
import type { PgInfra } from "../../../infra/postgres/runtime"

type Dependencies = { cachingPgInfra: PgInfra; cachingPgHasher: (data: string) => string; logger?: Logger }

/**
 * A provider for Medusa's Caching module (Modules.CACHING) that keeps entries
 * in Postgres. Implements ICachingProviderService (@medusajs/types
 * dist/caching/index.d.ts) with the semantics of the module's built-in
 * MemoryCachingProvider (@medusajs/caching dist/providers/memory-cache.js):
 * keys and tags hashed (sha-256 here, xxhash64 there), `get` by tags returns an
 * array, tag "*" clears everything, and a strategy-driven clear
 * (`autoInvalidate: true`) skips entries stored with `autoInvalidate: false`.
 *
 * One table for every instance is what makes it correct across instances: an
 * entry written on one is read on another, and a clear is one DELETE that
 * every instance sees on its next read, so no invalidation has to be fanned
 * out. The cost is a database round trip per read (docs/adr/0013).
 */
export class PostgresCachingProvider implements ICachingProviderService {
  static identifier = "caching-postgres"

  private readonly infra: PgInfra
  private readonly hasher: (data: string) => string

  constructor({ cachingPgInfra, cachingPgHasher }: Dependencies) {
    this.infra = cachingPgInfra
    this.hasher = cachingPgHasher
  }

  async get({ key, tags }: { key?: string; tags?: string[] }): Promise<any> {
    if (key) {
      const [row] = await this.infra.query<{ data: string }>(
        `select data from ${INFRA_SCHEMA}.caching_entry where key = $1 and expires_at > now()`,
        [this.hasher(key)]
      )
      return row ? JSON.parse(row.data) : null
    }
    if (tags?.length) {
      const rows = await this.infra.query<{ data: string }>(
        `select data from ${INFRA_SCHEMA}.caching_entry where tags && $1::text[] and expires_at > now()`,
        [tags.map((tag) => this.hasher(tag))]
      )
      return rows.map((row) => JSON.parse(row.data))
    }
    return null
  }

  async set({
    key,
    data,
    ttl,
    tags,
    options,
  }: {
    key: string
    data: object
    ttl?: number
    tags?: string[]
    options?: { autoInvalidate?: boolean }
  }): Promise<void> {
    await this.infra.query(
      `insert into ${INFRA_SCHEMA}.caching_entry (key, data, tags, auto_invalidate, expires_at)
       values ($1, $2, $3::text[], $4, now() + make_interval(secs => $5))
       on conflict (key) do update set data = excluded.data, tags = excluded.tags,
         auto_invalidate = excluded.auto_invalidate, expires_at = excluded.expires_at`,
      [
        this.hasher(key),
        JSON.stringify(data),
        (tags ?? []).map((tag) => this.hasher(tag)),
        options?.autoInvalidate ?? true,
        ttl ?? 3600,
      ]
    )
  }

  async clear({
    key,
    tags,
    options,
  }: {
    key?: string
    tags?: string[]
    options?: { autoInvalidate?: boolean }
  }): Promise<void> {
    if (key) {
      await this.infra.query(`delete from ${INFRA_SCHEMA}.caching_entry where key = $1`, [this.hasher(key)])
      return
    }
    if (!tags?.length) return
    if (tags.includes("*")) {
      await this.infra.query(`delete from ${INFRA_SCHEMA}.caching_entry`)
      return
    }
    const hashed = tags.map((tag) => this.hasher(tag))
    if (!options) {
      await this.infra.query(`delete from ${INFRA_SCHEMA}.caching_entry where tags && $1::text[]`, [hashed])
      return
    }
    if (options.autoInvalidate === true) {
      await this.infra.query(`delete from ${INFRA_SCHEMA}.caching_entry where tags && $1::text[] and auto_invalidate`, [hashed])
    }
  }

  async shutdown(): Promise<void> {
    await this.infra.release("cachingPgInfra")
  }
}

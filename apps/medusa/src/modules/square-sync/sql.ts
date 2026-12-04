import { generateEntityId } from "@medusajs/framework/utils"

/**
 * The SQL surface the sync engine needs: positional `$n` parameters and
 * nested transactions (an inner `tx` joins the outer one). The engine is
 * written against this so its idempotency rules are plain SQL, and so the same
 * code runs on Medusa's knex connection (ContainerRegistrationKeys.PG_CONNECTION)
 * in production and in the integration suite.
 */
export interface SyncDb {
  query<R = Record<string, unknown>>(sql: string, params?: readonly unknown[]): Promise<R[]>
  tx<T>(fn: (db: SyncDb) => Promise<T>): Promise<T>
}

type KnexLike = {
  raw(sql: string, bindings: unknown[]): Promise<{ rows: unknown[] }>
  transaction<T>(fn: (trx: KnexLike) => Promise<T>): Promise<T>
}

/** knex uses `?` bindings; `$n` placeholders are rewritten in order (a `$n` may repeat). */
export function toKnexBindings(sql: string, params: readonly unknown[]): { sql: string; bindings: unknown[] } {
  if (/\?/.test(sql)) throw new Error("square-sync SQL must not contain '?'; use $n parameters")
  const bindings: unknown[] = []
  const text = sql.replace(/\$(\d+)/g, (_, n: string) => {
    const index = Number(n) - 1
    if (index < 0 || index >= params.length) throw new Error(`missing SQL parameter $${n}`)
    bindings.push(params[index])
    return "?"
  })
  return { sql: text, bindings }
}

export function knexDb(knex: KnexLike, inTransaction = false): SyncDb {
  return {
    async query(sql, params = []) {
      const { sql: text, bindings } = toKnexBindings(sql, params)
      // Rows are typed by the caller's SELECT list (each query names its columns).
      return (await knex.raw(text, bindings)).rows as never
    },
    tx(fn) {
      if (inTransaction) return fn(this)
      return knex.transaction((trx) => fn(knexDb(trx, true)))
    },
  }
}

/** Ids in the format Medusa's DML models use (prefix_ULID). */
export const newId = (prefix: string): string => generateEntityId(undefined, prefix)

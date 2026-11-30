import { PostgresAdvisoryLockProvider } from "@medusajs/locking-postgres/dist/services/advisory-lock"

/**
 * Medusa's official Postgres locking provider (@medusajs/locking-postgres
 * 2.23.1, dist/services/advisory-lock.js, PostgresAdvisoryLockProvider),
 * implementing ILockingProvider (@medusajs/types dist/locking/index.d.ts),
 * with one fix for restart recovery.
 *
 * `execute` keeps the official design, transaction-scoped advisory locks
 * (pg_advisory_xact_lock) that Postgres releases when the transaction ends or
 * its connection dies, so a crashed process holds nothing, and that work
 * through PgBouncer's transaction mode. Two changes: the wait is bounded in
 * the database (`SET LOCAL lock_timeout`) as well as in JavaScript, because the
 * official Promise.race leaves the blocked query holding a pooled connection
 * until the lock frees; and keys are taken in sorted order, so two callers
 * locking the same keys in different orders cannot deadlock.
 *
 * `acquire` keeps a row in the `locking` table. The official provider never
 * reclaims a row whose `expiration` has passed when the caller's owner differs
 * (it throws "Failed to acquire lock" for any other owner, expired or not), so
 * a process killed between acquireLockStep and releaseLockStep, for example
 * mid-checkout (complete-cart.js takes the cart lock with ttl 120), leaves
 * that cart unlockable forever. This subclass deletes expired rows for the
 * keys first, then defers to the official logic.
 */
type Execute = { execute(sql: string, params?: unknown[]): Promise<unknown> }
type Transactional = { transactional<T>(fn: (manager: Execute) => Promise<T>): Promise<T> }

export class RecoveringPostgresLockProvider extends PostgresAdvisoryLockProvider {
  static identifier = "locking-postgres"

  async execute<T>(keys: string | string[], job: (signal?: AbortSignal) => Promise<T>, args?: { timeout?: number; expire?: number }): Promise<T> {
    // Same default and floor as the official provider: 5 seconds, at least 1.
    const timeout = Math.max(Number(args?.timeout ?? 5) || 1, 1)
    const hash = (this as unknown as { hashStringToInt(key: string): number }).hashStringToInt
    const ids = [...new Set((Array.isArray(keys) ? keys : [keys]).map((key) => hash(key)))].sort((a, b) => a - b)
    const manager = this.manager as unknown as Transactional
    return await manager.transactional(async (tx) => {
      // An integer, so the interpolation is safe; SET cannot take a bind parameter.
      await tx.execute(`SET LOCAL lock_timeout = '${Math.round(timeout * 1000)}ms'`)
      try {
        for (const id of ids) await tx.execute("SELECT pg_advisory_xact_lock(?)", [id])
      } catch (error) {
        if (/lock timeout/i.test(String((error as Error).message))) throw new Error("Timed-out acquiring lock.")
        throw error
      }
      return await job()
    })
  }

  async acquire(keys: string | string[], args?: { ownerId?: string | null; expire?: number }): Promise<void> {
    const list = Array.isArray(keys) ? keys : [keys]
    if (list.length) {
      // The official provider runs its SQL through the same call
      // (`this.getManager().execute`); the declared type is the base EntityManager.
      await (this.manager as unknown as { execute(sql: string, params: unknown[]): Promise<unknown> }).execute(
        `DELETE FROM locking WHERE id IN (${list.map(() => "?").join(", ")}) AND expiration IS NOT NULL AND expiration <= NOW()`,
        list
      )
    }
    await super.acquire(keys, args)
  }
}

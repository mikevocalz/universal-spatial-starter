import { PostgresAdvisoryLockProvider } from "@medusajs/locking-postgres/dist/services/advisory-lock"

/**
 * Medusa's official Postgres locking provider (@medusajs/locking-postgres
 * 2.23.1, dist/services/advisory-lock.js, PostgresAdvisoryLockProvider),
 * implementing ILockingProvider (@medusajs/types dist/locking/index.d.ts),
 * with one fix for restart recovery.
 *
 * `execute` is untouched: transaction-scoped advisory locks
 * (pg_advisory_xact_lock), released by Postgres itself when the transaction
 * ends or its connection dies, so a crashed process holds nothing. They work
 * through PgBouncer's transaction mode.
 *
 * `acquire` keeps a row in the `locking` table. The official provider never
 * reclaims a row whose `expiration` has passed when the caller's owner differs
 * (it throws "Failed to acquire lock" for any other owner, expired or not), so
 * a process killed between acquireLockStep and releaseLockStep, for example
 * mid-checkout (complete-cart.js takes the cart lock with ttl 120), leaves
 * that cart unlockable forever. This subclass deletes expired rows for the
 * keys first, then defers to the official logic.
 */
export class RecoveringPostgresLockProvider extends PostgresAdvisoryLockProvider {
  static identifier = "locking-postgres"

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

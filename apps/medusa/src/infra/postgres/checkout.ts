import type { Pool, PoolClient } from "pg"

/**
 * Checks a client out of `pool` for `fn` and always returns it.
 *
 * pg-pool takes its own error listener off a client while it is checked out,
 * and pg's client emits 'error' when its backend goes away (a database
 * restart, Neon suspending the compute, a test resetting its database). With
 * nobody listening that is an uncaught exception that ends the process, even
 * though the pending query already rejects with the same error. So a listener
 * is held for the whole checkout, and a client that lost its connection is
 * released with that error, which makes the pool discard it.
 */
export async function withPoolClient<T>(pool: Pool, fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect()
  let lost: Error | undefined
  const onError = (error: Error) => {
    lost = error
  }
  client.on("error", onError)
  try {
    return await fn(client)
  } finally {
    client.removeListener("error", onError)
    client.release(lost)
  }
}

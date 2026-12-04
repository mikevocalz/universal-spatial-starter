// Shared set-up for the M4 HTTP suites: an admin session built the way
// Medusa's own route tests build one, and the Store API calls a checkout makes.
import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules, generateJwtToken } from "@medusajs/framework/utils"

export type Api = {
  get: (url: string, config?: object) => Promise<{ status: number; data: any }>
  post: (url: string, body?: unknown, config?: object) => Promise<{ status: number; data: any }>
  delete: (url: string, config?: object) => Promise<{ status: number; data: any }>
}

export type Headers = { headers: Record<string, string> }

export async function adminSession(container: MedusaContainer, email = "staff@atelier.test", metadata?: Record<string, unknown>): Promise<Headers> {
  const user = await container.resolve(Modules.USER).createUsers({ email, ...(metadata ? { metadata } : {}) })
  const identity = await container.resolve(Modules.AUTH).createAuthIdentities({
    provider_identities: [{ provider: "emailpass", entity_id: email }],
    app_metadata: { user_id: user.id },
  })
  const { jwtSecret } = container.resolve("configModule").projectConfig.http
  const token = generateJwtToken(
    { actor_id: user.id, actor_type: "user", auth_identity_id: identity.id, app_metadata: { user_id: user.id } },
    { secret: jwtSecret, expiresIn: "1h" },
  )
  return { headers: { authorization: `Bearer ${token}` } }
}

/** The error response of a request that should fail, or a test failure if it succeeded. */
export async function refused(request: Promise<unknown>): Promise<{ status: number; data: any }> {
  try {
    await request
  } catch (error) {
    const response = (error as { response?: { status: number; data: any } }).response
    if (response) return response
    throw error
  }
  throw new Error("Expected the request to be refused, and it succeeded.")
}

export const address = (postal_code: string, city = "New York", province = "us-ny") => ({
  first_name: "Ada",
  last_name: "Guest",
  address_1: "1 Main Street",
  city,
  province,
  postal_code,
  country_code: "us",
})

/**
 * Waits until the Postgres event bus has no event left to deliver
 * (docs/adr/0013-medusa-on-postgres-only.md). Events are pg-boss jobs that a
 * worker polls for, so "nothing changed for a moment" is not "every
 * subscriber has run"; an empty queue is.
 */
export async function eventQueueDrained(container: { resolve: (key: string) => unknown }, timeoutMs = 120_000): Promise<void> {
  const knex = container.resolve("__pg_connection__") as { raw(sql: string): Promise<{ rows: { n: number }[] }> }
  const deadline = Date.now() + timeoutMs
  for (;;) {
    const { rows } = await knex.raw(
      "select count(*)::int as n from medusa_jobs.job where name = 'medusa-events' and state in ('created', 'retry', 'active')"
    )
    if (!rows[0]?.n) return
    if (Date.now() > deadline) throw new Error(`events still queued after ${timeoutMs} ms: ${rows[0].n}`)
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
}

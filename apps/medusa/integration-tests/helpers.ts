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

export async function adminSession(container: MedusaContainer, email = "staff@atelier.test"): Promise<Headers> {
  const user = await container.resolve(Modules.USER).createUsers({ email })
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

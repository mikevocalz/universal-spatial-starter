import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { isLocalDatabase } from "../env"

/**
 * Refuses POST /auth/session, which turns a token into a cookie session,
 * outside local development. Medusa stores those sessions in Redis, in
 * DynamoDB, or else in the memory of the process that made them
 * (@medusajs/framework dist/http/express-loader.js); this app uses neither of
 * the first two (ADR 0013), so such a session would vanish on restart and be
 * unknown to every other instance. Staff and customers authenticate with
 * bearer tokens, which any instance verifies with JWT_SECRET; Medusa Admin is
 * built with ADMIN_AUTH_TYPE=jwt (medusa-config.ts).
 */
export function refuseProcessMemorySessions(env: NodeJS.ProcessEnv = process.env) {
  const strict = env.NODE_ENV === "production" || !isLocalDatabase(env.DATABASE_URL?.trim() || undefined)
  return (_req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) => {
    if (!strict) return next()
    next(
      new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Cookie sessions are not available on this server. Send the token as a bearer token instead."
      )
    )
  }
}

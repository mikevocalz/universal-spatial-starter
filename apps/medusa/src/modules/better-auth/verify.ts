// Verifies the Better Auth session JWT a signed-in client holds
// (docs/evidence/W4/CONTRACT.md, "Session JWT"): EdDSA over Ed25519, keys at
// `/payload-api/auth/jwks`, `iss` and `aud` the API origin, 15 minutes.
// Claims: `sub` (the Better Auth user id), `email`, `email_verified`, `name`
// and `role`.
//
// jose is ESM only. It is imported lazily, the way @medusajs/auth-emailpass
// loads scrypt-kdf (dist/services/emailpass.js, loadScrypt), because Jest under
// --experimental-vm-modules refuses require() of an ES module.

export type BetterAuthVerifierOptions = {
  /** Absolute URL of the Better Auth JWKS, for example https://atelier.example/payload-api/auth/jwks. */
  jwksUrl: string
  /** Expected `iss`: the Better Auth base origin (packages/payload/src/auth/options.ts, jwt plugin). */
  issuer: string
  /** Expected `aud`. Better Auth sets the same origin as the issuer. */
  audience: string
  /** Longest lifetime accepted, in seconds, measured from `iat`. Better Auth issues 15 minutes. */
  maxTokenAgeSeconds?: number
  /** Clock skew allowed on `exp`, `nbf` and `iat`, in seconds. */
  clockToleranceSeconds?: number
  /** Refuse tokens whose `email_verified` is not true (docs/evidence/M2/DECISIONS.md 10). Default true. */
  requireVerifiedEmail?: boolean
}

export type BetterAuthClaims = {
  /** The Better Auth (Payload) user id. */
  sub: string
  email: string
  name: string | undefined
  role: string | undefined
  /** Whether Better Auth has verified the email address. */
  emailVerified: boolean
  /** Expiry, seconds since the epoch. */
  exp: number
}

/** A token that failed any check. The reason is logged, never returned to the caller. */
export class TokenRejected extends Error {}

type Jose = typeof import("jose", { with: { "resolution-mode": "import" } })
let jose: Promise<Jose> | undefined
const loadJose = (): Promise<Jose> => (jose ??= import("jose"))

const DEFAULT_MAX_AGE = 15 * 60
const DEFAULT_TOLERANCE = 5

/** The Better Auth jwt plugin's key pair: EdDSA only, never "none", never HS*. */
const ALGORITHMS = ["EdDSA"]

export function readVerifierOptions(options: Record<string, unknown> | undefined): BetterAuthVerifierOptions {
  const jwksUrl = typeof options?.jwksUrl === "string" ? options.jwksUrl.trim() : ""
  const issuer = typeof options?.issuer === "string" ? options.issuer.trim() : ""
  const audience = typeof options?.audience === "string" ? options.audience.trim() : ""
  if (!jwksUrl || !issuer || !audience) {
    throw new Error("The better-auth auth provider needs jwksUrl, issuer and audience.")
  }
  const url = new URL(jwksUrl)
  const local = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(url.hostname)
  if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) {
    throw new Error("BETTER_AUTH_JWKS_URL must be https (plain http only on localhost).")
  }
  return {
    jwksUrl: url.toString(),
    issuer,
    audience,
    maxTokenAgeSeconds: typeof options?.maxTokenAgeSeconds === "number" ? options.maxTokenAgeSeconds : DEFAULT_MAX_AGE,
    clockToleranceSeconds: typeof options?.clockToleranceSeconds === "number" ? options.clockToleranceSeconds : DEFAULT_TOLERANCE,
    requireVerifiedEmail: options?.requireVerifiedEmail !== false,
  }
}

/** One verifier per provider instance, so the JWKS is fetched once and cached by jose. */
export function createBetterAuthVerifier(options: BetterAuthVerifierOptions) {
  let keySet: ReturnType<Jose["createRemoteJWKSet"]> | undefined

  return async function verifyBetterAuthToken(token: unknown): Promise<BetterAuthClaims> {
    if (typeof token !== "string" || token.length === 0 || token.length > 4096) {
      throw new TokenRejected("token missing or oversized")
    }
    const { createRemoteJWKSet, jwtVerify } = await loadJose()
    // jose caches the keys and refetches when a token names an unknown kid,
    // at most once per cooldown, so a key rotation in Better Auth is picked up.
    keySet ??= createRemoteJWKSet(new URL(options.jwksUrl), { timeoutDuration: 5000 })
    let payload: Record<string, unknown>
    try {
      ;({ payload } = await jwtVerify(token, keySet, {
        algorithms: ALGORITHMS,
        issuer: options.issuer,
        audience: options.audience,
        requiredClaims: ["sub", "exp", "iat"],
        maxTokenAge: options.maxTokenAgeSeconds ?? DEFAULT_MAX_AGE,
        clockTolerance: options.clockToleranceSeconds ?? DEFAULT_TOLERANCE,
      }))
    } catch (error) {
      // jose's errors carry a `code` (ERR_JWT_EXPIRED, ERR_JWKS_NO_MATCHING_KEY, ...).
      const detail = error as { code?: unknown; message?: unknown; cause?: unknown }
      throw new TokenRejected(`${String(detail?.code ?? "ERR")}: ${String(detail?.message ?? error)}`)
    }
    const sub = payload.sub
    const email = payload.email
    if (typeof sub !== "string" || sub.length === 0 || sub.length > 64) throw new TokenRejected("bad sub")
    if (typeof email !== "string" || !email.includes("@") || email.length > 320) throw new TokenRejected("bad email")
    return {
      sub,
      email: email.toLowerCase(),
      name: typeof payload.name === "string" && payload.name.trim() ? payload.name.trim().slice(0, 120) : undefined,
      role: typeof payload.role === "string" ? payload.role : undefined,
      emailVerified: payload.email_verified === true,
      exp: payload.exp as number,
    }
  }
}

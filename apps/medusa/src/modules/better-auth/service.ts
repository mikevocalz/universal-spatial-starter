// Medusa auth provider for Better Auth (prompt 3 M2, "One identity").
//
// Shape from Medusa's provider reference
// (https://docs.medusajs.com/resources/references/auth/provider) and the
// installed emailpass provider (@medusajs/auth-emailpass
// dist/services/emailpass.js, EmailPassAuthService): extend
// AbstractAuthModuleProvider, set a static `identifier`, implement
// `authenticate` with the AuthIdentityProviderService
// (@medusajs/types dist/auth/provider.d.ts: retrieve, create, update).
//
// The auth identity's entity_id is the Better Auth user id (`sub`). Its
// user_metadata keeps the email and name from the newest token, so a change
// made in Better Auth reaches Medusa on the next exchange.
//
// Only POST /store/identity/session calls this provider. Medusa's generic
// /auth/customer/better-auth routes are closed in src/api/middlewares.ts,
// because they would mint a Medusa token with the global jwtExpiresIn instead
// of one that ends when the Better Auth token does.
import type { AuthenticationInput, AuthenticationResponse, AuthIdentityProviderService, Logger } from "@medusajs/framework/types"
import { AbstractAuthModuleProvider, MedusaError } from "@medusajs/framework/utils"

import { createBetterAuthVerifier, readVerifierOptions, TokenRejected, type BetterAuthClaims } from "./verify"

export const BETTER_AUTH_PROVIDER = "better-auth"

/** Every failure answers the same way, so a caller learns nothing about why. */
const REJECTED: AuthenticationResponse = { success: false, error: "Authentication failed" }

type Injected = { logger: Logger }

function isNotFound(error: unknown): boolean {
  return error instanceof MedusaError ? error.type === MedusaError.Types.NOT_FOUND : (error as { type?: string })?.type === MedusaError.Types.NOT_FOUND
}

export class BetterAuthProviderService extends AbstractAuthModuleProvider {
  static identifier = BETTER_AUTH_PROVIDER
  static DISPLAY_NAME = "Better Auth"

  protected readonly logger_: Logger
  protected readonly verify_: (token: unknown) => Promise<BetterAuthClaims>
  protected readonly requireVerifiedEmail_: boolean

  static validateOptions(options: Record<string, unknown>): void {
    readVerifierOptions(options)
  }

  constructor({ logger }: Injected, options: Record<string, unknown>) {
    // @ts-expect-error AbstractAuthModuleProvider's constructor takes the same two arguments (emailpass does the same).
    super(...arguments)
    this.logger_ = logger
    const verifierOptions = readVerifierOptions(options)
    this.verify_ = createBetterAuthVerifier(verifierOptions)
    this.requireVerifiedEmail_ = verifierOptions.requireVerifiedEmail ?? true
  }

  async authenticate(data: AuthenticationInput, service: AuthIdentityProviderService): Promise<AuthenticationResponse> {
    // Medusa's generic /auth/:actor_type/:auth_provider route sets
    // actor_type; the exchange (src/identity/session.ts) does not. Refusing
    // here closes that route however its path is spelled (for example
    // percent-encoded), which a path matcher alone cannot promise.
    if ((data as { actor_type?: unknown }).actor_type !== undefined) return REJECTED
    let claims: BetterAuthClaims
    try {
      claims = await this.verify_((data.body as Record<string, unknown> | undefined)?.token)
    } catch (error) {
      if (error instanceof TokenRejected) {
        this.logger_.warn(`better-auth: token rejected (${error.message})`)
        return REJECTED
      }
      throw error
    }

    if (this.requireVerifiedEmail_ && !claims.emailVerified) {
      this.logger_.debug("better-auth: token refused, email not verified")
      return REJECTED
    }
    const userMetadata = { email: claims.email, name: claims.name ?? null }
    try {
      let identity
      try {
        identity = await service.retrieve({ entity_id: claims.sub })
      } catch (error) {
        if (!isNotFound(error)) throw error
        try {
          identity = await service.create({ entity_id: claims.sub, user_metadata: userMetadata })
        } catch (createError) {
          // A sign-in on another device created it first; use that one.
          identity = await service.retrieve({ entity_id: claims.sub })
          if (!identity) throw createError
        }
      }
      const current = identity.provider_identities?.find((p) => p.provider === BETTER_AUTH_PROVIDER)?.user_metadata ?? {}
      if (current.email !== userMetadata.email || (current.name ?? null) !== userMetadata.name) {
        identity = await service.update(claims.sub, { user_metadata: userMetadata })
      }
      return { success: true, authIdentity: identity }
    } catch (error) {
      this.logger_.error(`better-auth: could not resolve the auth identity: ${error instanceof Error ? error.message : String(error)}`)
      return REJECTED
    }
  }

  /** Accounts are made in Better Auth only (prompt 3 law 6). */
  async register(): Promise<AuthenticationResponse> {
    return REJECTED
  }

  /** No redirect flow: the client already holds the token. */
  async validateCallback(): Promise<AuthenticationResponse> {
    return REJECTED
  }

  /** Nothing to update here; Better Auth owns the credentials. */
  async update(): Promise<AuthenticationResponse> {
    return REJECTED
  }
}

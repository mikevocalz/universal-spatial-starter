# 5. Admin topology: a separate `apps/admin-vite` on `@payloadcms/tanstack-start`

Date: 2026-11-28

## Status

Accepted (owner decision, 2026-11-28). `apps/admin-vite` built against Payload `4.0.0-beta.12` before the decision was accepted.

Amended 2026-11-29 by W4c: `apps/admin-vite` hosts the admin at `/admin` and serves `/payload-api` for it, while `apps/web` keeps its `/payload-api` mount and stays the Better Auth `baseURL` until the hosting lane picks production domains. Decision 2 below is deferred, not dropped: moving the Better Auth `baseURL` to the admin host would send customers' social callbacks, reset links and session cookies there ([Auth contract](../AUTH-CONTRACT.md#host-and-mount)). Decision 4 landed as `RootThemeSync` (C2).

## Context

Payload needs a host for its admin panel and REST API. The Payload ecommerce template mounts both inside the Next.js storefront, in a `(payload)` route group. NYC-MON runs them as a separate app instead: `apps/admin-vite`, a TanStack Start app built with Vite and Nitro on `@payloadcms/tanstack-start`. W4 asks for Payload and auth "the NYC-MON way", and the W5 3D model console ports from `admin-vite` views.

What the audit found:

- NYC-MON `admin-vite` at `718994d8` installs, builds (`vite build`, exit 0, no env vars) and typechecks on Payload `4.0.0-beta.6`.
- Bumped to `4.0.0-beta.12` with payload-better-auth `0.40.0-next.0` and its patch, the build passes; both typechecks fail with one error, `Shell.tsx(185,80)`, because `useTheme().setTheme('auto')` moved to `useRootTheme` in `@payloadcms/ui@4.0.0-beta.12`.
- With payload-better-auth `0.40.0-next.2` the build fails to resolve `drizzle-orm`. [ADR 0010](0010-payload-and-auth-versions.md) handles that.
- The mounts: Payload REST at `/payload-api` (`packages/payload/src/auth/options.ts:49`, served by `apps/admin-vite/src/routes/_payload/payload-api.$.ts:56`), Better Auth at `/payload-api/auth` (`options.ts:50`, `:267`), admin at `/admin`.
- `admin-vite` needs `@payloadcms/tanstack-start`, `@payloadcms/db-postgres`, `pg`, `sharp`, `better-auth` and the auth plugin as direct dependencies, because pnpm isolation hides them from Nitro otherwise (NYC-MON ADR 0003 `:48`).
- The template's Stripe webhook, `/api/payments/stripe/webhooks`, has to be mounted by whichever app serves the Payload REST API.

## Decision

1. Port `apps/admin-vite` from NYC-MON keeping only the routes ATELIER needs or adapts. Every Alexa, OAuth, guardian, egg and Mon route is LEAVE under law 11.
2. `admin-vite` hosts the Payload admin at `/admin`, Payload REST at `/payload-api`, Better Auth at `/payload-api/auth`, and the Stripe webhook under `/payload-api`. The storefronts (`apps/web`, `apps/mobile`) are clients of that API and do not mount Payload.
3. The `(payload)` route group from the ecommerce template is rejected; the template's `(app)` storefront routes are adapted into `apps/web`.
4. The beta.12 theme fix (`useRootTheme` in place of `useTheme().setTheme('auto')`) lands with the port.
5. Fallback, from decision 3: if `admin-vite` does not build against the pinned Payload, W4 uses the in-Next admin and records why in a new ADR that supersedes this one.

## Alternatives considered

- **In-Next admin, as the template does.** One fewer app to deploy, and the template's code fits it as written. Rejected: W4 asks for the NYC-MON wiring, the W5 model console ports from `admin-vite`, and a separate app keeps Payload's server dependencies out of the storefront's Next build.
- **Payload inside the Expo Router API routes.** No reference implementation in NYC-MON or the template. Rejected.

## Consequences

- Three deployable web surfaces: storefront (Next), admin and API (`admin-vite` on Vercel through Nitro's `vercel` preset, `vite.config.ts:160-180`), and the Expo apps.
- The storefront origins go in `BETTER_AUTH_TRUSTED_ORIGINS`. What else cross-origin calls to `/payload-api` need is for W4 to check against the installed Payload and Better Auth.
- Runtime against a database was NOT VERIFIED in the audit. W4 verifies it.

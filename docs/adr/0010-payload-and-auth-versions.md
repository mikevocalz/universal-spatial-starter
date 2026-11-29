# 10. Payload and auth versions: beta.12 with payload-better-auth next.2 and re-created patches

Date: 2026-11-28

## Status

Accepted. Owner decision 4 (`docs/evidence/PR0/DECISIONS.md:10`) as amended by "Q4 follow-up after the Phase 0 audit (PR #28)" in the same file. Mike, 2026-11-28: "payload v4 needs to be the latest".

## Context

NYC-MON runs Payload `4.0.0-beta.6`, `@delmaredigital/payload-better-auth` `0.40.0-next.0`, better-auth 1.7.28, and three auth patches: `@better-auth__core@1.7.28.patch`, `better-call@1.4.6.patch` and `@delmaredigital__payload-better-auth@0.40.0-next.0.patch` (AUDIT.md:566-596). [ADR 0009](0009-dependency-policy.md) says ATELIER takes the newest release line.

What the audit found on 2026-11-28:

- `payload` `beta` is `4.0.0-beta.12`, and every `@payloadcms/*` package ATELIER needs publishes beta.12 with a `payload` peer of exactly `4.0.0-beta.12`: plugin-ecommerce, plugin-seo, plugin-form-builder, richtext-lexical, live-preview-react (no payload peer), db-postgres, tanstack-start, ui, next, plugin-mcp (AUDIT.md:708-777).
- Those React-peered packages need `react ^19.3.1`, and `@payloadcms/next` needs `next >=16.4.5` (AUDIT.md:692-694).
- payload-better-auth `0.40.0-next.2` peers `payload >=4.0.0-beta.0 <4.0.0-canary.0 || …`, which accepts beta.12, and declares `engines.node >=24.22.1` (AUDIT.md:839-847, :1383). Its `latest` tag, 0.14.2, is the Payload 3 line (AUDIT.md:1415).
- next.2 is not a drop-in. NYC-MON's next.0 patch fails at hunk #3; without it, the `admin-vite` build fails to resolve `drizzle-orm`, which next.2 imports in `dist/adapter/atomic-postgres.js:1` (AUDIT.md:872-902).
- The bugs NYC-MON patched are still present in the newest versions: `isAPIError` in `@better-auth/core@1.7.29` (`dist/utils/is-api-error.mjs:5`) and `better-call@1.4.6` (`dist/utils.mjs:60`), the `toResponse` envelope in better-call 1.4.6 (`dist/to-response.mjs:127-132`), the `runBeforeHooks` envelope in better-auth 1.7.29 (`dist/api/dispatch.mjs:121-125`), and the adapter error translation in payload-better-auth next.2 (`dist/adapter/index.js:421-428`). Only the JWKS double-s slug fix landed upstream (`:310-316`) (AUDIT.md:859-866).
- On beta.12, NYC-MON's console has one type error: `useTheme().setTheme('auto')` moved to `useRootTheme` in `@payloadcms/ui@4.0.0-beta.12` (AUDIT.md:886-891).
- better-auth 1.7.29 was published 2026-11-28T16:30:57Z; pnpm's 24-hour release-age gate blocks it until about 2026-11-29T16:31Z (AUDIT.md:848).

## Decision

1. **Payload:** `payload` and every `@payloadcms/*` package at `4.0.0-beta.12`, the newest `beta`, pinned exactly in the catalog. One version across all `@payloadcms/*` packages. W4 re-checks the dist-tag the day it starts and takes a newer beta if one exists.
2. **Auth:** `@delmaredigital/payload-better-auth@0.40.0-next.2` (`next` tag), `better-auth` 1.7.29, `@better-auth/passkey` 1.7.29 and `better-call` 1.4.6. The better-auth family moves together, since passkey and expo 1.7.29 peer `better-auth ^1.7.29` (AUDIT.md:1413).
3. **Patches:** for each NYC-MON patch, W4 tests the bug's case against the new pins. A patch still needed is rewritten against the new version, with a regression test that fails without it. A patch no longer needed is dropped with a written reason. The slug half of the payload-better-auth patch is dropped: upstream fixed it.
4. **`drizzle-orm`** is added at the version next.2's adapter expects (`0.45.2`, AUDIT.md:847), as a declared dependency where the admin resolves it.
5. **Install waits out the release-age gate** on better-auth 1.7.29. No gate bypass.
6. **The pinned-next.0 fallback is not used.** next.0 with its old patch builds on beta.12 (AUDIT.md:904), but it is not the newest release.
7. **Upstream:** the same fixes go to delmaredigital/payload-better-auth and better-auth as issues or PRs, linked from each patch file.
8. React 19.3.1 and a Node floor of `^24.22.3` are prerequisites, made in W0 part a ([ADR 0009](0009-dependency-policy.md)).

## Alternatives considered

- **Stay on NYC-MON's beta.6 and next.0.** Proven to build and typecheck (AUDIT.md:787-831), but behind the newest releases. Rejected by decision 4.
- **beta.12 with payload-better-auth next.0 and its old patch.** Builds today (AUDIT.md:904). Rejected in the Q4 follow-up: it pins an older auth plugin to keep an old patch working.
- **Wait for upstream fixes before W4.** No date for any of them. Rejected; the re-created patches carry links to the upstream reports so they can be dropped when fixes land.

## Consequences

- W4 owns four or five patch files against prerelease and fast-moving packages. Each Payload or better-auth bump re-runs every patch's regression test; a patch that no longer applies fails install (`ERR_PNPM_PATCH_FAILED`), which is the signal to re-create or drop it.
- `better-call` has no catalog entry in NYC-MON and is pinned only by its patch key and the lockfile (AUDIT.md:578, :678). W4 gives it a catalog pin so a different resolved version cannot skip the patch.
- Runtime against a database, the better-auth 1.7.29 typecheck and the Shell.tsx fix were NOT VERIFIED in the audit (AUDIT.md:911). W4 verifies them.

## Outcome in W4a (2026-11-29)

- Dist-tags re-checked the day W4 started: `payload` `beta` is still `4.0.0-beta.12` (no newer beta; `canary` is not a release), payload-better-auth `next` is still `0.40.0-next.2`, `better-auth` `latest` is 1.7.29. Installed once pnpm's release-age gate cleared it (published 2026-11-28T16:30:57Z).
- Patches: one re-created (`@better-auth__core@1.7.29.patch`); the better-call `isAPIError` patch was re-created, then dropped once the 1.7.29 run showed it no longer changes a Better Auth response; the envelope, error-translation and JWKS hunks dropped. Each has a regression test or a written reason. Details, red-green results and the upstream report text: [`docs/evidence/W4/PATCHES.md`](../evidence/W4/PATCHES.md).
- `better-call` 1.4.6 has a catalog pin. `drizzle-orm` 0.45.2 is a declared dependency of `packages/payload` (`docs/DEPENDENCIES-HELD.md`).
- `@better-auth/api-key` is not installed: the plugin marks it an optional peer, and ATELIER uses no API keys.
- Runtime against Postgres is verified (local Postgres 18 and CI's service container); see `docs/evidence/W4/INVENTORY.md`.
- The `useRootTheme` fix is W4c's: W4a ports no admin code.

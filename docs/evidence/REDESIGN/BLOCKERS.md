# Redesign blockers

Things that stopped or bent a step, with the exact error and what was done. Newest last.

## B1. Auditor: Medusa would not start (SWC binding cache)

`pnpm dev` in `apps/medusa` with `SWC_NATIVE_BINDING_CACHE` unset failed with `Cannot find module '/Volumes/QNX/work/atelier-redesign/apps/medusa/medusa-config'`, caused by `Error: Failed to load native binding` in `@swc/core@1.16.22`. A cache under `/Volumes/QNX/cache` failed with `cache root has a parent writable by another user without trusted sticky protection` (`/Volumes/QNX` is group-writable). Resolved as M7's REVIEW describes: `SWC_NATIVE_BINDING_CACHE=$HOME/Library/Caches/swc-native` (the path the M-lane gate scripts already use). Medusa then reported `Server is ready on port: 9000`.

## B2. Auditor: a production `next start` refuses plain-http auth and missing Bunny

- Every `/payload-api` request on the production server failed with `[payload-api] request failed Error: BETTER_AUTH_URL must use https in production.` (`packages/payload/src/auth/env.ts:75`). For the local audit, `BETTER_AUTH_URL` was set to `https://localhost:3100` while the server listens on plain http. Reads of published content work; sign-in on this local build was not tried and is not expected to work.
- `STOREFRONT_REVALIDATE_URL` must be https in production (`packages/payload/src/env.ts:55`), so it was left unset. Revalidation was triggered by posting to `/api/revalidate` directly.
- Payload refuses a production start without Bunny (`packages/payload/src/env.ts:151-152`). Placeholder values were set (`BUNNY_CDN_URL=https://audit-not-configured.invalid`). The seeded photographs are bundled (`starterAsset` keys), so the store renders; any upload would fail.

Consequence for later lanes: a local production build with Payload needs these three settings or a local TLS proxy. Lanes that capture production builds should record which they used. None of this was changed in app code.

## B3. Auditor: Medusa cannot read Payload content without a service-account key

Medusa's `payload_product` link needs `PAYLOAD_API_KEY` (`apps/medusa/src/modules/payload/service.ts`, `isConfigured`). The key in the copied database is encrypted with another session's `PAYLOAD_SECRET`, which this lane does not have. A new service account ("redesign-audit medusa sync", ids 2 and 3; id 2 is unused, from a first run that was killed after it wrote the row) was created in `atelier_redesign_payload` with the Payload local API from a throwaway script, deleted after use. The key sits only in the gitignored `apps/medusa/.env`.

## B4. Auditor: product pages prerendered before Payload was reachable

`next build` prerenders `/products/[slug]` while only Medusa is up, so Medusa's Payload link cannot answer at build time. After `next start`, `POST /api/revalidate` with `{"tags":["products"]}` returned `{"revalidated":["products"]}`, and the next read carried Payload content (`payload_product` present on `arc-sofa`). Captures were taken after that.

## Not run by the auditor

- Lighthouse on `/shop` and `/products/[slug]`: owned by the `perf` lane. Line 14 is NOT VERIFIED.
- Simulators and emulators: ruled out by the owner for this job (`DECISIONS.md` R3). Line 15's native half is NOT VERIFIED.

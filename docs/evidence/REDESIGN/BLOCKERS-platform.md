# Platform lane blockers

## PB1. B3 has no content until a 3D model is approved

The B3 bento ("View in your room", product pages) ships as schema and validation. Payload refuses it on a product whose model is not approved (`roomBentoNeedsModel`, `packages/payload/src/collections/Products.ts`). No seeded product has an approved model, so no product page shows B3 yet. Unblocks when an admin or merchandiser approves a product's model in Payload's 3D models (W5 D11 names those two roles) and a merchandiser adds the B3 block under that product's buy box.

## PB2. `/shop` is not redirected

The brief asked for `/shop` → `/` (308). The tree no longer matches the prompt's premise: `/shop` is the Medusa catalog and `/home` renders page `home` (ADR 0018). `/home` redirects instead. See `DECISIONS-platform.md` P1. If the owner wants the web catalog removed, add `{ source: '/shop', destination: '/', permanent: true }` to `apps/web/next.config.ts` `redirects()` and repoint the header's Shop link.

## PB3. Local production start needs the B2 settings from BLOCKERS.md

The curl proof ran on `next start -p 3210` with `BETTER_AUTH_URL=https://localhost:3210` and the stack's placeholder Bunny values, as `BLOCKERS.md` B2 describes. `STOREFRONT_REVALIDATE_URL` stays unset locally (https only in production), so a publish was not driven end to end through the hook; the route and the hook are unit-tested and the route was called directly.

## PB4. The Payload seed process does not exit

`seedContent` finished (its result line printed, the pages are in the database) but the `node` process stayed alive afterwards and was stopped by hand. `content-cli.ts` calls `payload.destroy()` the same way; this looks like an open handle in Payload 4 beta or the auth plugin, not in the seed. NOT VERIFIED which.

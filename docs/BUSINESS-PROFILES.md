# Business profiles

One codebase, many businesses: each deployment serves one business, chosen by four settings. The business's industry template switches optional modules on or off, and every surface reads the same profile. Payload denies a disabled module's data, the web routes answer 404, the native app guards its screens, and navigation leaves its entries out. ATELIER, the furniture demo, is what you get with no settings.

The registry is [`packages/app/business/capabilities.ts`](../packages/app/business/capabilities.ts). It imports nothing, so Payload, Next, Metro and `node --test` all load the same file.

## The isolation model

A business is a deployment, not a row. Each business has:

- its own Payload database (`DATABASE_URL`), with its own migrations;
- its own Medusa database and Medusa server (`apps/medusa/.env`);
- its own Better Auth secret and URL, its own provider accounts in test mode (Stripe, RevenueCat, PostHog, Sentry, Bunny), and its own mobile builds.

Nothing partitions rows inside a shared database, so two businesses must never share one. Payload enforces this at start-up. The first start after the migrations atomically records the business slug in Payload's key-value table (`payload_kv`, key `business:deployment`). Every later start compares, and a deployment whose `BUSINESS_SLUG` differs from the recorded owner refuses to start. See [Recovery](#recovery) for the message and the fix. Medusa has no such marker yet: keep `apps/medusa/.env` per business.

The profile comes only from deployment settings. No request header, cookie, query string or user field can select another business; `GET /payload-api/business-capabilities` answers the same profile to every caller.

## Settings

| Variable | Default | Values |
| --- | --- | --- |
| `BUSINESS_SLUG` | `atelier` | Lowercase slug, at most 63 characters. Recorded as the database owner |
| `BUSINESS_INDUSTRY` | `furniture` | `furniture`, `restaurant`, `apparel`, `grocery`, `education`, `services`, `wholesale`, `digital` |
| `BUSINESS_ENABLE` | empty | Comma-separated modules to add to the template |
| `BUSINESS_DISABLE` | empty | Comma-separated modules to remove from the template |

The web app (which also serves Payload under `/payload-api`) reads these at runtime and when it builds. The mobile app copies them into `extra.business` in [`apps/mobile/app.config.ts`](../apps/mobile/app.config.ts) when it builds, so set the same values in the EAS profile's `env` for that business. An unknown industry or module, a module in both lists, or a module whose prerequisite is off throws at start-up on the server and at launch in the app, naming the variable. Nothing falls back to another configuration.

## Modules

Catalog, product pages, search, bag, checkout, orders and accounts are the commerce core and are always on. These modules switch:

| Module | Needs | Screens (web and native) | Payload |
| --- | --- | --- | --- |
| `wishlist` | | Saved (`/wishlist`, a tab) | `wishlists` and its endpoints |
| `showroom` | | Showroom and its rooms (`/showroom`) | `showroom-rooms` and its presentation endpoint |
| `spaces` | | Studio (`/spaces`, a tab), room projects, Measure a room | `room-projects` and room export |
| `configurator` | | Configure (`/products/[slug]/configure`) | the piece export endpoint |
| `ar` | | View in your room (`/products/[slug]/ar`, phones) | |
| `inbox` | | Inbox and conversations (`/inbox`) | `conversations`, `messages`, `quotes` and their endpoints |
| `consultations` | `inbox` | Consultations and video calls (`/consultations`) | `consultation-slots` and its endpoints |
| `membership` | `spaces` | Membership and Studio+ plans (`/account/membership`) | `membership-plans` |
| `delivery-tracking` | | Track delivery (`/track`) | |
| `returns` | | Returns and exchanges (`/returns`) | |
| `kitchen` | | Shop shows the menu instead of the catalog; the order receipt shows the kitchen's status. On by default for `restaurant` and `grocery`, off for the furniture demo | None. Medusa gates it instead: the menu, kitchen-status and kitchen display routes answer 404 and placed orders get no kitchen ticket ([`apps/medusa/src/modules/restaurant/feature.ts`](../apps/medusa/src/modules/restaurant/feature.ts)) |

When a module is off:

- **Payload.** Its collections stay registered, so tables, migrations, relationships and existing rows are kept. Every access check denies (REST and local calls that do not override access), every custom endpoint answers 404 before it reads or writes, and the admin hides the collection. Server code that passes `overrideAccess: true`, such as account deletion, still reaches the rows. Code: [`packages/payload/src/business/gate.ts`](../packages/payload/src/business/gate.ts). Membership's entitlement and webhook endpoints stay on, so a provider event is never lost.
- **Web.** The route's layout calls `requireBusinessModule`, which answers 404 for a typed or remembered address. [`apps/web/lib/business-routes.test.ts`](../apps/web/lib/business-routes.test.ts) fails if a module route lacks the guard.
- **Native.** A module tab is declared `hidden`, which Expo Router makes unreachable by any link. A module's pushed screen sits behind a closed `Stack.Protected`, which sends a deep link to the stack's anchor.
- **Navigation.** No tab, rail, drawer, header action, website menu or footer shows the module's entries. A screen nested under a module's screen must belong to the same module; `registryProblems` checks it.

Each registry entry names its module (`module:` in [`packages/app/navigation/registry.ts`](../packages/app/navigation/registry.ts)). Adding a screen to a module is that one field, plus the web layout guard.

## Industry templates

| Industry | Modules on |
| --- | --- |
| `furniture` | All of them: the ATELIER demo |
| `restaurant` | `wishlist`, `inbox`, `delivery-tracking` |
| `apparel` | `wishlist`, `inbox`, `delivery-tracking`, `returns` |
| `grocery` | `wishlist`, `inbox`, `delivery-tracking` |
| `education` | `inbox`, `consultations` |
| `services` | `inbox`, `consultations` |
| `wholesale` | `wishlist`, `inbox`, `consultations`, `delivery-tracking`, `returns` |
| `digital` | `wishlist`, `inbox` |

A template is a starting point. For example, `BUSINESS_INDUSTRY=restaurant BUSINESS_ENABLE=consultations` gives a restaurant that books private-dining consultations.

## Provision a business

Two businesses, side by side in development, each with its own database. The second Postgres container keeps the first one untouched:

```sh
# Business A: the ATELIER furniture demo, on the database from Getting started.
pnpm db:migrate
pnpm business:provision        # Claimed this database for "atelier" (furniture): wishlist, showroom, ...

# Business B: a restaurant, on its own database.
docker run -d --name lunch-counter-db -e POSTGRES_PASSWORD=pass -e POSTGRES_USER=user -e POSTGRES_DB=lunch -p 5433:5432 postgres:18
export DATABASE_URL=postgresql://user:pass@localhost:5433/lunch
export BUSINESS_SLUG=lunch-counter BUSINESS_INDUSTRY=restaurant
pnpm db:migrate
pnpm business:provision        # Claimed this database for "lunch-counter" (restaurant): wishlist, inbox, delivery-tracking
pnpm business:status           # configured profile, recorded owner, and whether they match
```

Then, for each business:

1. Give Medusa its own database and run `pnpm --filter medusa db:migrate` against it ([Backend](BACKEND.md)).
2. Seed only what the business uses. `pnpm seed --target payload` loads the ATELIER furniture catalog, so run it for furniture businesses only. `seed:showroom-demo` refuses when `showroom` is off.
3. Create staff with `pnpm --filter @acme/payload seed:admin` against that business's database.
4. For the apps, set the same four `BUSINESS_*` values in the web deployment's environment and in the EAS build profile's `env`, then build.

In production, the same order applies per business: database, `pnpm db:migrate` with the direct connection string, `pnpm business:provision`, then deploy. A start before the migrations logs that the database is not claimed yet and claims it on the next start after they run.

## What this does not cover yet

- Theme, brand name and copy per business: the storefront still says ATELIER. The settings choose modules, not a look.
- Industry-specific features beyond the `kitchen` module (table booking, sizes and fits, perishables, course enrolment, tiered wholesale prices, digital delivery). Those are modules still to build; each adds a registry entry, a prerequisite list, and the gates above.
- A Medusa-side ownership marker. Of the modules, only `kitchen` is gated in Medusa so far: its feature gate calls the same `resolveBusinessProfile`, so set the same `BUSINESS_*` values on the Medusa deployment.
- Seed catalogs for industries other than furniture.

## Recovery

**"This database belongs to business "X", but BUSINESS_SLUG is "Y".** The deployment points at another business's database. Payload refuses to start, so nothing was served. Either `DATABASE_URL` is wrong (fix it and redeploy) or `BUSINESS_SLUG` is (set it back). Never "fix" it by reassigning the marker unless the business really was renamed: that would hand X's customers, orders and inbox to Y.

**A business was renamed.** Set the new `BUSINESS_SLUG`, then move the marker once, naming the old owner so a typo cannot move the wrong database:

```sh
pnpm business:reassign --from old-slug
```

Then redeploy the web app and rebuild the mobile apps with the new value.

**A database was restored from a backup.** The marker travels with the data. `pnpm business:status` shows the owner; deploy the matching business against it.

**A module was turned off by mistake.** Turning a module off deletes nothing. Restore the previous `BUSINESS_ENABLE` or `BUSINESS_DISABLE`, restart or redeploy the web app, and rebuild the mobile apps; the rows are served again. Before turning `consultations` off on purpose, finish or cancel upcoming bookings; before turning `inbox` off, close open conversations.

**The server starts but the app shows different tabs.** The mobile build carries the settings it was built with. Rebuild with the same values as the server. The server still decides: a stale app's calls to a disabled module get 403 or 404.

**Start-up fails with a `BUSINESS_*` message.** The setting is invalid; the message names the variable and the allowed values. Fix the value; there is no fallback by design.

**The marker is malformed.** Someone edited `payload_kv` by hand. Check `pnpm business:status`, delete the `business:deployment` row in `payload.payload_kv` only if you are sure which business owns the data, and run `pnpm business:provision`.

[Back to the docs index](README.md)

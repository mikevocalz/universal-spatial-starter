# Customizing

Turn the starter into your product. Work top to bottom: identity first, because store builds and deep links depend on it, then brand, content and platforms. Keep your changes in the files named here and in new files, so later starter updates merge cleanly ([Upgrading](UPGRADING.md)).

## 1. App identity

Edit [`apps/mobile/app.config.ts`](../apps/mobile/app.config.ts):

| Field | Starter value | Notes |
| --- | --- | --- |
| `name` | `Spatial Starter` | The name under the app icon |
| `slug` | `universal-spatial-starter` | The Expo project slug; changing it after `eas init` makes a new EAS project |
| `scheme` | `spatialstarter` | Deep-link scheme, `spatialstarter://`. Set `AUTH_NATIVE_APP_ORIGIN` to the new scheme too, or native sign-in is refused |
| `ios.bundleIdentifier` | `dev.spatialstarter.app` | Must be unique on the App Store; you cannot change it after release |
| `android.package` | `dev.spatialstarter.app` | Same for Google Play and the headset stores |
| `icon`, `android.adaptiveIcon` | `apps/mobile/assets/images/*` | Replace the images, keep the paths |

Also update `name` and `description` in the root `package.json`, the web metadata in `apps/web/app/layout.tsx`, and `NEXT_PUBLIC_SITE_URL` / `EXPO_PUBLIC_APP_URL` in your env files.

The backend carries the ATELIER name too: Better Auth's `appName`, the passkey `rpName` and the two-factor `issuer` in `packages/payload/src/auth/options.ts`, the email `BRAND` in `packages/payload/src/auth/templates.ts`, the page title suffix in `packages/payload/src/payload.config.ts`, and the store, sales channel and warehouse names in `apps/medusa/src/scripts/seed.ts`.

## 2. Package scope (optional)

Internal packages use the `@acme/*` scope. To rename it, replace `@acme/` across the repo (package names, `workspace:*` dependencies, imports, `optimizePackageImports` in `apps/web/next.config.ts`), then run `pnpm install` and `pnpm check`. The rename is mechanical; skip it if you don't publish packages.

## 3. Brand

- **Colors and type scale:** [`packages/theme/tokens.ts`](../packages/theme/tokens.ts) is the only file where a hex value may appear. Change the primitive palettes and the `semantic` roles, then regenerate the CSS:

  ```bash
  pnpm --filter @acme/theme build
  ```

- **Fonts:** files live in `packages/assets/fonts` with their licenses. Add your own there and record them in [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).
- **Components:** check your palette in Storybook (`pnpm dev:storybook`); the a11y addon flags contrast failures. See [Design system](DESIGN_SYSTEM.md).

## 4. Words

Screen copy lives in modules, not in components:

- `packages/app/copy/*.ts`: shell, navigation and screen copy (Shop, Spaces, Showroom, Inbox, Account, Search, Notifications).
- `packages/app/storefront/copy/*.ts`: storefront copy (home, product, bag).

Labels in the drawer, tabs and rail come from `label` and `shortLabel` in [`packages/app/navigation/registry.ts`](../packages/app/navigation/registry.ts).

## 5. Navigation

The registry is the single list of routes. To add a screen:

1. Build it in `packages/app/screens/` (or scaffold a feature with `pnpm gen feature <name>`).
2. Add a thin route file to `apps/mobile/app` and `apps/web/app` that renders it.
3. Add or edit its registry entry and set `status: 'live'`.
4. Run `pnpm verify:routes`.

To hide a screen, set it back to `planned` or give it a `flag`. Nav surfaces never show a `planned` route.

## 6. Catalog and images

Start with the [complete catalog and seed guide](SEED-CATALOG.md). It explains stable SKU identities versus display material values, seed ownership, how to adapt the reference catalog without affecting a live merchant, and publication review. The ATELIER-only fixture and importer assumptions must be reviewed when moving to another industry. Preserve the reviewed lighting override file during asset-pack regeneration, or replace it with a reviewed mapping for the new catalog.


Replace the ATELIER products in `packages/assets/seed/products.json`, the images in `packages/assets/seed/media/`, and the materials in `packages/app/storefront/materials.ts`. Regenerate `catalog.ts` and the bundled images with `tooling/build-starter-images.mjs` (its header lists the arguments), then validate:

```bash
pnpm seed
```

Update `LEAD_SLUGS` in `packages/app/storefront/catalog.ts` to the products that get the full product page, and record the source of every image in [SOURCE_PROVENANCE.md](SOURCE_PROVENANCE.md).

The same `products.json` feeds both backends. `pnpm --filter medusa seed:catalog` creates the products, variants, prices and stock in Medusa, and `pnpm seed --target payload` loads the words, photographs, materials and the home page into Payload. The store's region (United States, USD), sales channels and warehouse are in `apps/medusa/src/scripts/seed.ts`. See [Backend](BACKEND.md#seed-data).

## 7. Starter labs

The five labs (Showcase, Native, Hybrid, Game, Immersive) and the web design directions are behind the `labs` flag: on in development, off in production. To remove them for good, delete their registry entries, their route files in both apps and their screens, then run `pnpm verify:routes`. `docs/perf/budgets.json` and the Rive and Viro verify scripts are keyed to these routes, so update or remove those budgets and checks in the same change.

## 8. Platforms you don't ship

- **No headsets:** you can ship phone, tablet and web without ever building `questDebug` or `picoDebug`. To remove them, drop the Quest and PICO plugins and their entries from `app.config.ts`, remove `@expo-pico/core` and the Meta layout packages from `apps/mobile/package.json`, and remove the PICO steps from CI. Viro stays, because the Immersive lab uses it on every platform.
- **No web:** `apps/web` also serves `/payload-api`, and its origin is `BETTER_AUTH_URL`, which the native app signs in against. Move that API to another host first (the handler is `@acme/payload/handler`, which `apps/admin-vite` already mounts), then delete `apps/web`, its CI steps and its `turbo.json` task, and keep `react-native-web` only if Storybook still needs it.
- **No Medusa:** delete `apps/medusa`, its `medusa` CI job and its `turbo.json` tasks, and load Payload with `pnpm seed --target payload --standalone`, which creates the products in Payload itself. Payload's price and stock panel then says Medusa is not connected.
- **No native:** delete `apps/mobile` and the native CI jobs. The packages still build for the web.

Run `pnpm check` and a full CI run after any of these.

## 9. Environments and services

Fill in the providers you use in each environment file and remove the groups you don't. The variable list and where each value comes from: [Environments](ENVIRONMENT.md).

[Back to the docs index](README.md)

## Change the app's navigation

Start with the [navigation decision](adr/0018-atelier-native-spatial-navigation.md) and [device matrix](navigation/TEST-MATRIX.md). Add or change destinations, drawer links, icons and the live Bag badge source in `packages/app/navigation/registry.ts`. Keep paths stable when only a label changes. If you change the destinations themselves, give each live path a corresponding Expo Router and Next route, declare a fixed native trigger at build time, and run `node tooling/verify-routes.mjs`. Do not build a conditional trigger list from a session or a resize event.

The [three-destination buyer fixture](../packages/app/navigation/buyer-registry.test.ts) passes a different registry to the same shell model and the iOS and Android record mappers (**automated**); it does not ship another app or certify that app's device layout. For a new symbol, update the shared map and the Android vector resources together. Tailwind and Uniwind need no new config.

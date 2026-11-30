# Dependencies held below npm's newest

Decision 15 (`docs/evidence/PR0/DECISIONS.md`) moves every dependency to its newest version on npm. A package stays behind only when its newest release breaks a build or a peer range, or when pnpm's 24-hour release-age gate has not cleared it yet. Each row says why and when it was checked. Re-check every row at the start of each workstream, and delete a row in the PR that moves the package.

Checked on 2026-11-28 with `pnpm outdated -r`, `npx expo install --check` in `apps/mobile`, `npm view <pkg> dist-tags time peerDependencies`, and `node_modules/expo/bundledNativeModules.json` from expo 58.1.0.

## Peer range or build

| Package | Kept | Newest | Why it is held | Checked |
| --- | --- | --- | --- | --- |
| `typescript` | 6.0.3 | 7.0.2 | `typescript-eslint` 8.74.0 (its `latest`) and `@typescript-eslint/parser` 8.74.0 peer `typescript ">=4.8.4 <6.1.0"`. `eslint-config-next` 16.4.6 depends on `typescript-eslint`, and `eslint-config-expo` 58.0.4 on `@typescript-eslint/parser`. 6.0.3 is the newest 6.x. | 2026-11-28 |
| `eslint` | 9.39.5 | 10.16.0 | `eslint-plugin-import` 2.32.0 peers `eslint "^2 \|\| ... \|\| ^9"`, `eslint-plugin-react` 7.37.5 peers `"... \|\| ^9.7"`, and `eslint-plugin-jsx-a11y` 6.10.2 peers `"... \|\| ^9"`. All three are their packages' `latest` and come in through `eslint-config-expo` 58.0.4 and `eslint-config-next` 16.4.6. `typescript-eslint` 8.74.0 and `eslint-plugin-react-hooks` 7.1.1 already accept `^10.0.0`. npm marks 9.39.5 deprecated ("This version is no longer supported"), so this row has a cost: move as soon as the three plugins accept 10. | 2026-11-28 |
| `pnpm` (`packageManager`) | 12.22.0 | 12.23.0 | 12.23.0 enforces `blockExoticSubdeps` against lockfile entries (its CHANGELOG, "pnpm install and pnpm install --frozen-lockfile now enforce blockExoticSubdeps"). `pnpm install` fails with `ERR_PNPM_EXOTIC_SUBDEP`: "react-native-nitro-image@0.15.2-nitro-v1.1 (resolved via git-repository) is not allowed in subdependencies when blockExoticSubdeps is enabled", and the same for `react-native-vision-camera@5.2.5-nitro-v1.1`. Both are Nitro V1 forks that `react-native-vision-camera-worklets` and `-resizer` peer on. Naming them in `overrides` did not clear it. Turning the policy off would trade a supply-chain check for a version bump, so pnpm stays on 12.22.0 until the forks are published to a registry. | 2026-11-28 |
| `graphql` | 16.15.0 | 17.1.0 | Added in W4c for `apps/admin-vite`. `@payloadcms/tanstack-start` 4.0.0-beta.12 peers `graphql ^16.8.1` and depends on `@payloadcms/graphql` 4.0.0-beta.12, which also peers `^16`. 16.15.0 is the newest 16.x. Moves when Payload's peer range does. | 2026-11-29 |
| `eslint-plugin-react-hooks` (under `eslint-config-expo` only) | 7.0.1 | 7.1.1 | Main's lockfile already resolved it to 7.0.1 for `eslint-config-expo`. W4c's new `apps/admin-vite` importer made pnpm re-resolve it to 7.1.1, whose `react-hooks/refs` rule reports 29 errors in `packages/ui` ("Cannot access refs during render": `adaptive-panes/AdaptivePanes.tsx`, `audio/AudioPlayer.native.tsx` and others). A scoped override (`eslint-config-expo>eslint-plugin-react-hooks: 7.0.1`) keeps main's resolution; `eslint-config-next` keeps 7.1.1. Moves when the UI lane clears those refs errors. | 2026-11-29 |
| `drizzle-orm` | 0.45.2 | 0.45.4 | Added in W4 for `@delmaredigital/payload-better-auth` 0.40.0-next.2's Postgres adapter (`dist/adapter/atomic-postgres.js:1`). The plugin and `@payloadcms/drizzle` 4.0.0-beta.12 both depend on exactly 0.45.2, so they hand the adapter tables built by 0.45.2; declaring 0.45.4 would install a second copy that neither uses ([ADR 0010](adr/0010-payload-and-auth-versions.md) decision 4). Moves when `@payloadcms/drizzle` does. | 2026-11-29 |

## Expo SDK 58 pins

`npx expo install --check` decides these. SDK 58's `bundledNativeModules.json` names the versions below, and a newer one makes the check fail. They move with the next Expo SDK that names them. Expo `latest` is 58.1.0; no stable SDK above 58 is published (`next` is 58.0.11, `canary` is 59.0.0-canary).

| Package | Kept | Newest | SDK 58 range | Checked |
| --- | --- | --- | --- | --- |
| `react-native-gesture-handler` | 3.3.0 | 3.5.0 | `~3.3.0` | 2026-11-28 |
| `react-native-reanimated` | 4.7.1 | 4.8.0 | `4.7.1`. 4.8.0 also peers `react-native-worklets "0.14.x"`, so it can only move with worklets. | 2026-11-28 |
| `react-native-worklets` | 0.13.0 | 0.14.0 | `0.13.0` | 2026-11-28 |
| `react-native-keyboard-controller` | 1.22.7 | 1.24.0 | `1.22.7` | 2026-11-28 |
| `react-native-svg` | 15.16.0 | 15.16.1 | `15.16.0` | 2026-11-28 |
| `@stripe/stripe-react-native` | 0.81.0 | 0.85.1 | `0.81.0`. Added in the commerce workstream for PaymentSheet ([ADR 0015](adr/0015-commerce-and-stripe-boundary.md)); [ADR 0009](adr/0009-dependency-policy.md) keeps native modules on the SDK's pin. | 2026-11-29 |
| `@sentry/react-native` | 8.28.1 | 8.37.0 | `~8.28.1` | 2026-11-29 |
| `@stripe/stripe-react-native` | 0.81.0 | 0.85.1 | `0.81.0`. Added in M5 for PaymentSheet; SDK 58's `bundledNativeModules.json` names 0.81.0 exactly, so `expo install --check` fails on anything newer. | 2026-11-29 |

## Release-age gate

pnpm refuses versions published less than 24 hours ago (`minimumReleaseAge`). The gate is not bypassed. These move once it clears.

| Package | Kept | Newest | Published | Gate clears | Checked |
| --- | --- | --- | --- | --- | --- |
| `lucide-react` | 1.83.0 | 1.84.0 | 2026-11-29T06:11:17Z | 2026-11-30T06:11Z | 2026-11-29 |
| `@tanstack/react-start` | 1.169.7 | 1.170.0 | 2026-11-28T19:24:21Z | 2026-11-29T19:24Z | 2026-11-29 |

## Not covered by `pnpm outdated`

Git and vendored pins (`kinetrell`, `@rive-app/react-native`, `react-native-vision-camera*`, `react-native-nitro-image`, `react-native-fast-tflite`, `@reactvision/react-viro`, `nitro-canvas-in-Vision`, `@expo-pico/core`, `expo-horizon-core`) are Nitro V1 or fork builds of each package's npm `latest`. The lanes that own those forks bump them by rebuilding their release branches; see the comments beside each pin in `pnpm-workspace.yaml`.

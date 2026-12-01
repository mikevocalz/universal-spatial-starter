# Dependencies held below npm's newest

Decision 15 (`docs/evidence/PR0/DECISIONS.md`) moves every dependency to its newest version on npm. A package stays behind only when its newest release breaks a build or a peer range, or when pnpm's 24-hour release-age gate has not cleared it yet. Each row says why and when it was checked. Re-check every row at the start of each workstream, and delete a row in the PR that moves the package.

Initial compatibility checks on 2026-11-28 used `pnpm outdated -r`, `npx expo install --check` in `apps/mobile`, `npm view <pkg> dist-tags time peerDependencies`, and `node_modules/expo/bundledNativeModules.json` from expo 58.1.0.

The Dec 1, 2026 [registry candidate run 46589401846](https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46589401846) checked the direct dependency graph (`pnpm outdated --recursive --format=json`, exit 1 for available updates, empty stderr), emitted direct and resolved lockfile graphs, and installed the regenerated lockfile with `pnpm install --frozen-lockfile`. The latest pnpm probe passed the old base graph's supply-chain policies at 12.25.1; the candidate's normal frozen install and 43 build/typecheck/lint tasks also passed. The genuine artifact lockfile (Git blob `efdaaa8191620c3789ce54002337b0431abe3bd6`, SHA-256 `23f2bc88fe435419db8917ab5480ed92062e4aa66d808f3dd354ceab98b08765`) was committed as `a1955c61`. The candidate checks do not replace strict PR CI or a complete catalog/override dist-tag audit.

## Peer range or build

| Package | Kept | Newest | Why it is held | Checked |
| --- | --- | --- | --- | --- |
| `typescript` | 6.0.3 | 7.0.2 | `typescript-eslint` 8.74.0 (its `latest`) and `@typescript-eslint/parser` 8.74.0 peer `typescript ">=4.8.4 <6.1.0"`. `eslint-config-next` 16.4.6 depends on `typescript-eslint`, and `eslint-config-expo` 58.0.4 on `@typescript-eslint/parser`. 6.0.3 is the newest 6.x. | 2026-11-28 |
| `eslint` | 9.39.5 | 10.16.0 | `eslint-plugin-import` 2.32.0 peers `eslint "^2 \|\| ... \|\| ^9"`, `eslint-plugin-react` 7.37.5 peers `"... \|\| ^9.7"`, and `eslint-plugin-jsx-a11y` 6.10.2 peers `"... \|\| ^9"`. All three are their packages' `latest` and come in through `eslint-config-expo` 58.0.4 and `eslint-config-next` 16.4.6. `typescript-eslint` 8.74.0 and `eslint-plugin-react-hooks` 7.1.1 already accept `^10.0.0`. npm marks 9.39.5 deprecated ("This version is no longer supported"), so this row has a cost: move as soon as the three plugins accept 10. | 2026-11-28 |
| `graphql` | 16.15.0 | 17.1.0 | Added in W4c for `apps/admin-vite`. `@payloadcms/tanstack-start` 4.0.0-beta.12 peers `graphql ^16.8.1` and depends on `@payloadcms/graphql` 4.0.0-beta.12, which also peers `^16`. 16.15.0 is the newest 16.x. Moves when Payload's peer range does. | 2026-11-29 |
| `eslint-plugin-react-hooks` (under `eslint-config-expo` only) | 7.0.1 | 7.1.1 | Main's lockfile already resolved it to 7.0.1 for `eslint-config-expo`. W4c's new `apps/admin-vite` importer made pnpm re-resolve it to 7.1.1, whose `react-hooks/refs` rule reports 29 errors in `packages/ui` ("Cannot access refs during render": `adaptive-panes/AdaptivePanes.tsx`, `audio/AudioPlayer.native.tsx` and others). A scoped override (`eslint-config-expo>eslint-plugin-react-hooks: 7.0.1`) keeps main's resolution; `eslint-config-next` keeps 7.1.1. Moves when the UI lane clears those refs errors. | 2026-11-29 |
| `drizzle-orm` | 0.45.2 | 0.45.4 | Added in W4 for `@delmaredigital/payload-better-auth` 0.40.0-next.2's Postgres adapter (`dist/adapter/atomic-postgres.js:1`). The plugin and `@payloadcms/drizzle` 4.0.0-beta.12 both depend on exactly 0.45.2, so they hand the adapter tables built by 0.45.2; declaring 0.45.4 would install a second copy that neither uses ([ADR 0010](adr/0010-payload-and-auth-versions.md) decision 4). Moves when `@payloadcms/drizzle` does. | 2026-11-29 |

| `react-native-purchases` and `react-native-purchases-ui` | 11.1.0 | 12.0.0 | v12 uses SwiftPM-only iOS integration; the starter's production Expo iOS setup uses CocoaPods (including Nitro V1 podspec integration and Stripe's `disableSPM`). Keep both RevenueCat packages on the same compatible 11.x version until an isolated SwiftPM experiment proves native builds, purchases and restore. [RevenueCat's current migration guide](https://www.revenuecat.com/docs/sdk-guides/react-native-cocoapods-to-spm-migration) explicitly identifies Expo Router as lacking SPM support in SDK 58; the migration is not currently viable for this production Expo app. Existing CocoaPods releases remain available after trunk becomes read-only on 2026-12-02. The registry also reports `hotfix` 11.1.1 for both packages; evaluate that matched pair's publication age and pod compatibility independently of v12. | 2026-12-01 (registry); native migration unverified |
| `react-native-get-random-values` | 1.11.0 | 2.1.0 | `@fishjam-cloud/react-native-client` 0.31.2 declares 1.11.0 as an exact peer; see `docs/evidence/W8/REVIEW.md`. Do not override the peer simply to bump the number. | 2026-12-01 (registry) |

## Expo SDK 58 pins

`npx expo install --check` decides these. SDK 58's `bundledNativeModules.json` names the versions below, and a newer one makes the check fail. They move with the next Expo SDK that names them. Expo `latest` is 58.1.0; no stable SDK above 58 is published (`next` is 58.0.11, `canary` is 59.0.0-canary).

| Package | Kept | Newest | SDK 58 range | Checked |
| --- | --- | --- | --- | --- |
| `react-native-gesture-handler` | 3.3.0 | 3.5.0 | `~3.3.0` | 2026-11-28 |
| `react-native-reanimated` | 4.7.1 | 4.8.0 | `4.7.1`. 4.8.0 also peers `react-native-worklets "0.14.x"`, so it can only move with worklets. | 2026-11-28 |
| `react-native-worklets` | 0.13.0 | 0.14.1 | `0.13.0` | 2026-12-01 |
| `react-native-keyboard-controller` | 1.22.7 | 1.24.0 | `1.22.7` | 2026-11-28 |
| `react-native-svg` | 15.16.0 | 15.16.2 | `15.16.0`; Expo compatibility check passed in run 46593037761. | 2026-12-01 |
| `@stripe/stripe-react-native` | 0.81.0 | 0.85.1 | `0.81.0`. Added in the commerce workstream for PaymentSheet ([ADR 0015](adr/0015-commerce-and-stripe-boundary.md)); [ADR 0009](adr/0009-dependency-policy.md) keeps native modules on the SDK's pin. | 2026-11-29 |
| `@sentry/react-native` | 8.28.1 | 8.37.0 | `~8.28.1` | 2026-11-29 |

## Release-age gate

pnpm refuses versions published less than 24 hours ago (`minimumReleaseAge`). The gate is not bypassed. These move once it clears.

Expired Lucide and TanStack Start holds are removed: 1.84.0 (both Lucide packages), 1.170.0 (TanStack Start), 3.14.31 (TanStack React Virtual), 0.5.40 (Vite RSC plugin) and pnpm 12.25.1 were resolved by the candidate run with the release-age and exotic-dependency policies retained.

A subsequent registry candidate run [46593037480](https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46593037480) reported the following newer versions. At the Dec 1 full audit snapshot (08:48 UTC), each was still within the 24-hour gate; recheck at or after the timestamp below, not by bypassing pnpm's policy.

| Package | Kept | Latest | Published (UTC) | Earliest eligible (UTC) |
| --- | --- | --- | --- | --- |
| `lucide-react` | 1.84.0 | 1.85.0 | 2026-12-01 06:14:13 | 2026-12-02 06:14:13 |
| `lucide-react-native` | 1.84.0 | 1.85.0 | 2026-12-01 06:18:59 | 2026-12-02 06:18:59 |
| `@vitejs/plugin-rsc` | 0.5.40 | 0.5.41 | 2026-12-01 03:48:43 | 2026-12-02 03:48:43 |
| `tailwind-merge` | 3.7.1 | 3.7.2 | 2026-11-30 23:17:09 | 2026-12-01 23:17:09 |
| `posthog-js` | 1.455.4 | 1.456.2 | 2026-11-30 13:45:55 | 2026-12-01 13:45:55 |
| `posthog-react-native` | 4.87.3 | 4.88.2 | 2026-12-01 06:13:00 | 2026-12-02 06:13:00 |
| `jose` | 6.2.18 | 6.2.19 | 2026-11-30 18:06:07 | 2026-12-01 18:06:07 |
| `skia-wasm` | 0.1.0 | 0.2.0 | 2026-12-01 10:18:15 | 2026-12-02 10:18:15 |
| `storybook` | 10.6.9 | 10.6.10 | 2026-12-01 09:33:31 | 2026-12-02 09:33:31 |
| `@storybook/addon-a11y` | 10.6.9 | 10.6.10 | 2026-12-01 09:26:32 | 2026-12-02 09:26:32 |
| `@storybook/addon-vitest` | 10.6.9 | 10.6.10 | 2026-12-01 09:29:49 | 2026-12-02 09:29:49 |
| `@storybook/react-vite` | 10.6.9 | 10.6.10 | 2026-12-01 09:30:45 | 2026-12-02 09:30:45 |
| RevenueCat matched 11.x hotfix pair | 11.1.0 | 11.1.1 (`hotfix`) | 2026-11-30 17:15:19 (later of pair) | 2026-12-01 17:15:19 |
| `@delmaredigital/payload-better-auth` | 0.40.0-next.2 | 0.40.0-next.3 (`next`) | 2026-11-30 20:14:55 | 2026-12-01 20:14:55 |

The initial full registry audit [46593037761](https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46593037761) reconciled 21 manifests, 723 declarations, 2,646 lock entries and 2,203 registry package names with no structural errors, but returned HTTP 429 for many dist-tag requests. It is **not** a successful complete freshness audit. The subsequent packument-based audit uses paced requests and coordinated rate-limit backoff; direct metadata captures publication times for every tag, including hotfixes and nightlies. The subsequent [successful audit 46608002754](https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46608002754/job/142505619665) completed at 08:48:53 UTC with 21 manifests, 723 declarations, 2,646 lock entries, 2,203 registry package names, zero structural errors and zero registry errors. Expo compatibility passed. This measures the PR test-merge commit `1bb7e6f8a92778922cc845e272a0c6701d338f06`; it is not a statement that every package is on latest. The full audit artifact includes the resolved graph and dist-tags.

## Outstanding registry candidates (not approved holds)

- `@sentry/nextjs` 11.21.0 cleared the 24-hour gate Dec 1 at 11:00:30 UTC. [Candidate run 46639575384](https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46639575384) passed supply-chain policy, frozen installation and 43/43 build/typecheck/lint tasks. The downloaded artifact ZIP SHA-256 `253894b29ab3a7703f55e9d4007086ead187c92a888650e79c8773ae662b2840`, lockfile SHA-256 `eeed505a5f0a94afcc2f0f36626646d9e463e77214e0f27aa1e83e2c707e5c31` and Git blob `54b6c380513a3d957efdb14b70cf0d7b6995a78e` match the generated log. All 22 logged hunks applied to original blob `ea7d3dcf2155e1c343ca9be2a933c7c5153d4073` reproduce that exact artifact. Committed as `6de7ee53`. Strict CI and the complete registry audit still must pass on the final refreshed graph.
- `@tanstack/react-virtual` 3.14.31 is selected after its age gate cleared at 12:16:22 UTC on Dec 1 (npm `latest` and publication time confirmed in run 46639575384). Candidate run 46649191938 regenerated the lockfile, passed frozen installation and 43/43 build/typecheck/lint tasks; the verified artifact Git blob `678c28625db0d411143f6f917715a265292558c1` is committed as `bb95cf03`, and the temporary candidate workflow is removed.

- `posthog-node` 6.2.1 (published 2026-11-30 06:29:08 UTC) is now selected. [Candidate run 46618487562](https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46618487562) passed frozen install, supply-chain policy and all 43 build/typecheck/lint tasks. The regenerated artifact ZIP SHA-256 `7a544b4b90a68ac6a6a989e9f56be536966f4ce7549ffd765e3b6b3d919c70f7` and contained lockfile SHA-256 `0ce817151a226cc12190d906ba76b4b19a9611ec04ff991d1dadb8e0303a6ea0` match the job log. Applying all six logged diff hunks to original Git blob `efdaaa8191620c3789ce54002337b0431abe3bd6` produced the same artifact Git blob `ea7d3dcf2155e1c343ca9be2a933c7c5153d4073`, committed as `1e25464f`. Strict CI [46626670689](https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46626670689) passed on the test-merge of head `e919689d`: 43/43 tasks, 162/162 Medusa tests, 17/17 infrastructure tests, Swift tests, native exports and bundle budgets. The [full registry audit 46626671195](https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46626671195/job/142570103815) completed at 10:40:51 UTC on test-merge `bdad4ef26263d0df81946aa84978184dfe9e3d49`: 21 manifests, 723 declarations, 2,648 lock entries, 2,203 registry names, zero structural or registry errors; Expo compatibility passed. Other releases remain subject to the age gates above. Skia 0.2.0 supersedes 0.1.1; any upgrade must move together with its runtime asset-version constant and browser checks.
- Payload 4.0.0-beta.12 is the selected `beta` tag across the Payload family (stable `latest` is 3.94.2). `@delmaredigital/payload-better-auth` follows `next` for this lane, not the stable 0.14.3 Payload 3 line. Nitro Modules and nitro-core share `alpha-nightly` 1.0.0-alpha.nightly.138.g43e09c161101; stable 0.37.2 is a different ABI lane.
- `react-native-audio-api` 1.1.0-nightly-80b51a1-20261128 → 1.1.0-nightly-c5cf7d7-20261201: deliberately pinned nightly lane; the full audit reports stable 1.0.2 (Nov 30 08:30:06 UTC) and nightly c5cf7d7 (Dec 1 00:22:57 UTC). The [stable recorder API](https://docs.swmansion.com/react-native-audio-api/docs/inputs/audio-recorder/) returns `Result` with `status` for `start()` and `stop()`, while the [next recorder API](https://docs.swmansion.com/react-native-audio-api/docs/next/inputs/audio-recorder/) rejects on failure and returns `FileInfo` directly. `packages/ui/audio/VoiceRecorder.native.tsx` catches rejected `start()`/`stop()` and reads `result.paths[0]` without testing `result.status`, so switching to stable is not a compatible drop-in. Validate the newer nightly's native compatibility before updating; the moving nightly is not a stable npm latest release.

## Not covered by `pnpm outdated`

Git and vendored pins (`kinetrell`, `@rive-app/react-native`, `react-native-vision-camera*`, `react-native-nitro-image`, `react-native-fast-tflite`, `@reactvision/react-viro`, `nitro-canvas-in-Vision`, `@expo-pico/core`, `expo-horizon-core`) are Nitro V1 or fork builds of each package's npm `latest`. The lanes that own those forks bump them by rebuilding their release branches; see the comments beside each pin in `pnpm-workspace.yaml`.

### Explicit patch, local and resolved-graph classification

The full registry audit 46626671195 artifact (`full-npm-registry-audit`, ID 15479225852) was inspected independently: 451 declaration rows on `latest`, 82 different from `latest`, 47 on another dist-tag, 8 pinned prereleases, 26 consumer peer ranges, 79 workspace links, 23 Git declarations and 7 vendored declarations. These are declaration rows (including catalog/manifest duplicates), not unique packages. The 2,648 resolved entries include 1,460 on `latest`, 1,092 different from `latest`, 80 on another dist-tag, 5 pinned prereleases, 9 Git and 2 vendored. Transitive resolutions are parent-owned and are not independent direct update requests; the report records each package/version, registry tag, integrity and peer constraints. Do not globally override them to latest across incompatible major ranges.

The three explicit patch targets are `react-native-nitro-modules@1.0.0-alpha.nightly.138.g43e09c161101` (ABI lane), `@rive-app/react-native@0.5.20-nitro-v1.0` and `react-native-fast-tflite@3.0.1-nitro-v1.0` (patched fork versions, not published stable npm packages). Their registry package names are compared for information, not a reason to replace the fork or drop the patch. Workspace links (`@acme/*`) are first-party code and have no npm freshness target. Vendored tarballs and Git URLs require source/ABI verification rather than a registry-version substitution. These counts describe the previous verified graph; regenerate the report after each lockfile change.

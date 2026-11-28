# 9. Dependency policy: newest release, holds written down

Date: 2026-11-28

## Status

Accepted. Owner decision 15 in `docs/evidence/PR0/DECISIONS.md:20`. Mike, 2026-11-28: "everything should be the most recent on npm!"

## Context

The starter pins exact versions (`.npmrc` `save-exact=true`) through the `pnpm-workspace.yaml` catalog and `overrides`. The Phase 0 outdated sweep (AUDIT.md item 11, :1425-1448) found:

- Expo `latest` is 58.1.0, which the starter has; no stable SDK above 58 exists (`next` 58.0.11, `canary` 59.0.0-canary) (AUDIT.md:1429).
- `react` and `react-dom` 19.3.0 against `latest` 19.3.1. Payload beta.12 peers `react ^19.3.1` on every React-peered package, so this bump is required (AUDIT.md:28, :693, :1434).
- `react-native-reanimated` 4.8.0 needs `react-native-worklets` 0.14.x, so the two move together (AUDIT.md:1436-1437).
- `typescript` 7.0.2 is blocked: `typescript-eslint` 8.74.0 peers `typescript >=4.8.4 <6.1.0` (AUDIT.md:1443).
- `@expo/metro-runtime` is held at 58.0.14 by an `overrides` entry while the catalog and SDK 58 want 58.0.17 (AUDIT.md:1433).
- Some packages publish their current line off `latest`: Payload v4 is on `beta` while `latest` is 3.94.2 (AUDIT.md:711), and `@delmaredigital/payload-better-auth` 0.40 is on `next` while `latest` 0.14.2 peers Payload 3 (AUDIT.md:1383, :1415). Nitro V1 is on `alpha-nightly` while `latest` is 0.37.2 (AUDIT.md:1444).
- Node: payload-better-auth 0.40 declares `engines.node >=24.22.1` and `payload@4.0.0-beta.12` declares `^24.22.3 || >=26.13.1`; the starter allows `>=24.15.0` (AUDIT.md:29, :1412).

## Decision

1. Every package ATELIER adds is pinned to the newest version on npm on the day its PR opens: the `latest` dist-tag, or the newest release line when `latest` is an older major (Payload v4 `beta`, payload-better-auth `next`, Nitro V1 `alpha-nightly`). Canary and internal tags are not releases and are not used.
2. Existing dependencies move to their newest version too. W0 (part a) runs the repo-wide sweep.
3. Expo-managed native modules move to the newest version their SDK accepts (`npx expo install --check`). The Expo SDK moves to the newest stable SDK when one is newer than 58.
4. Each bump passes `pnpm typecheck`, `pnpm lint`, `pnpm test`, the web build, both `expo export` runs and the bundle-size guard before it merges.
5. A package is held back only when its newest release breaks a build or a peer range. The hold goes in `docs/DEPENDENCIES-HELD.md` with the package, the held and newest versions, the exact error or peer range, and the date, and is re-checked at the start of each workstream. W0 part a creates that file with the first holds (TypeScript 7 is the first known one).
6. pnpm's release-age gate stays on. A release too new to install waits out the gate; nobody bypasses it (DECISIONS.md, "Q4 follow-up").
7. The Node floor rises to `^24.22.3`, and React to 19.3.1 in both the catalog and `overrides` (DECISIONS.md, "Q4 follow-up"). Both are W0 part a's changes.

## Alternatives considered

- **Pin to whatever the template or NYC-MON uses.** NYC-MON is on Payload beta.6 and better-auth 1.7.28, both behind. Rejected by decision 15.
- **Ranges (`^`) instead of exact pins.** Lets installs drift between CI runs. Rejected; `save-exact` stays.
- **Bypass the release-age gate for a needed release.** Rejected: the gate is supply-chain protection, and the cost is a one-day wait.

## Consequences

- More upgrade work in each workstream, in exchange for no stale majors at release.
- Prerelease lines (Payload beta, payload-better-auth next, Nitro alpha) can break between betas. Each move is tested by the gates in point 4, and patches against a prerelease are re-created per version, never applied blind ([ADR 0010](0010-payload-and-auth-versions.md)).
- `docs/DEPENDENCIES-HELD.md` is the one place to see what is behind and why.

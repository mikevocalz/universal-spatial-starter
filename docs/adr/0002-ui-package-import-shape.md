# 2. Public import shape of the UI packages

Date: 2026-11-28

## Status

Accepted (owner decision, 2026-11-28), made under the owner's standing "decide, don't ask" rule with the product-decisions skill. The public `exports` maps keep every existing key, and `@acme/app` gains additive subpaths for screens.

## Context

The tree-shaking brief (Phase 1) asks for one decision on how apps import the shared UI packages: per-component subpaths, or the root entry only, and how existing imports move without a breaking release.

What the packages look like today (`docs/perf/BUNDLE-BASELINE.md`, "Module format" and "Barrel files"):

- Every workspace package is consumed as TypeScript source with no build step. All entries are ESM.
- `@acme/ui` has a root entry (`index.ts`, 88 re-export statements reaching 313 local files) and 15 more subpaths: `./tw`, `./primitives`, `./html`, `./gpu`, `./three`, `./skia-wasm`, `./neon`, `./elements`, `./progress`, `./haptics`, `./icons`, `./native`, `./admin`, `./adaptive-panes`, `./adaptive-panes/parts`. `./haptics` and `./icons` carry `react-native` and `default` conditions.
- `@acme/app` exposed only `.`, a barrel over 19 local files, until #10 added screen subpaths for the route files.
- `@acme/spatial` (`.`, `./rive`), `@acme/theme` (`.`, `./theme.css`, `./theme-native.css`, `./switch`) and `@acme/assets` (`.`, `./rive`) have small maps.
- Web already drops unused exports: no probe module reaches the Turbopack graph. Native does not, because Expo CLI's tree-shaking switch is off (baseline, "Babel and Metro settings").

The brief lists two constraints. A per-component `exports` map is a breaking change unless every existing specifier keeps resolving. Adding `exports` keys also needs a resolution test in each consumer: Next.js, Metro for iOS and Android, `tsc` and Jest.

## Decision

1. Keep every existing specifier. No `exports` key is removed or renamed in any UI package (D3). The root entry `.` stays the default import for app code.
2. New subpaths are additive only. A package may gain a subpath when a measured build shows that a consumer's route bytes fall by importing it instead of the root. The first one is `@acme/app` `./screens/<Screen>` and `./providers/safe-area` for the route files (D4, merged in #10 with a measured native drop of 980 iOS and 912 Android `.hbc` bytes).
3. No per-component `exports` map for `@acme/ui` in this round. Its 15 subpaths already split the heavy areas (GPU, three, skia-wasm, admin), and web removes unused root exports today.
4. Inside each package, files import the module that defines a name, not the package's own barrels (D2). This changes no public name.
5. No breaking release. Because nothing is removed, existing app imports keep working unchanged; app code moves to a new subpath in the same PR that adds it.

Each new subpath must:

- keep `.web` / `.native` resolution working (add `react-native` and `default` conditions where the target file has platform variants, as `./haptics` and `./icons` do);
- add a `types` condition only if `tsc` fails to resolve the key without it (the packages ship `.ts` source, so the target file is its own type entry today);
- pass `next build`, `expo export` for iOS and Android, `pnpm typecheck` and the Jest suites before merge.

## Consequences

- No consumer has to change an import to keep building.
- The root barrels stay. On native, unused-export removal for them depends on Expo's tree-shaking flags (D7), not on this ADR.
- A new subpath is one more public specifier to support. Each one needs a measured reason in its PR.
- If a later change wants to remove a subpath or the root barrel, that is a breaking release and needs a new ADR.

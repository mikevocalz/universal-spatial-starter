# Upgrading

Two kinds of upgrade: pulling new starter releases into your fork, and moving dependencies forward. Both go through a branch and CI, never straight to `main`.

## Pull starter updates into your project

Keep the starter as a git remote called `upstream`, so you can merge its changes the same way you would merge a teammate's branch.

**Once, after you fork or clone:**

```bash
git remote add upstream https://github.com/mikevocalz/universal-spatial-starter.git
git fetch upstream
```

**Each time you want the latest starter:**

```bash
git fetch upstream
git switch -c chore/sync-starter
git merge upstream/main
pnpm install            # the lockfile, patches or vendor tarballs may have changed
pnpm check              # typecheck, lint, test and the route + Rive guards
```

Then open a PR from `chore/sync-starter` so CI runs the full set of gates.

**Where conflicts land, and what to keep:**

| Path | Usually | Resolve by |
| --- | --- | --- |
| `packages/app/copy/*`, `packages/app/storefront/copy/*` | Yours (your brand's words) | Keep yours; take any new keys from upstream |
| `packages/theme/tokens.ts` | Yours (your palette) | Keep your values; take new token names from upstream, then `pnpm --filter @acme/theme build` |
| `packages/app/navigation/registry.ts` | Mixed | Keep your entries and labels; take upstream's new entries and type changes. `pnpm verify:routes` tells you if they disagree |
| `apps/mobile/app.config.ts` | Yours (name, bundle id, scheme) | Keep your identity fields; take upstream's plugin and build-property changes |
| `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `patches/`, `vendor/` | Upstream | Take upstream's, then run `pnpm install` to regenerate the lockfile against your own additions |
| `docs/` | Upstream | Take upstream's unless you have rewritten a page for your team |

The smaller your edits to shared packages, the easier the merge. Put product-specific screens and domains in new files (`pnpm gen domain <name>`) rather than editing the starter's.

**Read before you merge:** the commit log since your last sync (`git log --oneline HEAD..upstream/main`) and any new [ADRs](adr/), which explain each decision that changes how the starter is built.

## Move dependencies forward

The policy is [ADR 0009](adr/0009-dependency-policy.md): every package on its newest release, exact pins, and a written reason for every hold.

1. See what is behind:

   ```bash
   pnpm outdated -r
   cd apps/mobile && npx expo install --check
   ```

2. Change the version in the `catalog:` block of `pnpm-workspace.yaml` (not in a package's `package.json`), then `pnpm install`.
3. Expo-managed native modules move only to the versions the current Expo SDK names. `npx expo install --check` is the judge.
4. Native dependency changed? Make a new development build (`pnpm ios`, `pnpm android`) before you test.
5. Run the gates CI runs: `pnpm check`, then `pnpm build`. CI also runs both `expo export` builds and the bundle-size budgets in `docs/perf/budgets.json`.
6. Can't move a package? Add a row to [DEPENDENCIES-HELD.md](DEPENDENCIES-HELD.md) with the held and newest versions, the exact error or peer range, and the date.

**Things that move together:** `react-native-reanimated` with `react-native-worklets`; every `@payloadcms/*` package with `payload`; the `better-auth` family. Upgrading one without the others breaks peer ranges.

**Things that are pinned on purpose:** React (forced to 19.3.1 by `overrides`), pnpm (12.22.0), TypeScript (6.0.x). Each has a reason in [DEPENDENCIES-HELD.md](DEPENDENCIES-HELD.md) or a comment in `pnpm-workspace.yaml`.

## Upgrade the Expo SDK

Follow Expo's guide for the target SDK (https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough/), with three extra steps for this repo:

1. Move every `expo*` and `@expo/*` entry in the catalog together, then run `npx expo install --fix` in `apps/mobile`.
2. Rebuild the vendored Viro tarball against the new SDK's React Native ([mikevocalz/viro](https://github.com/mikevocalz/viro)) and update its catalog entry. `apps/mobile/scripts/assert-viro-fork.mjs` checks the peer lanes and will fail until you do.
3. Re-check every patch in `patches/`. A patch for the old version fails install.

[Back to the docs index](README.md)

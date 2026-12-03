# UI pass baseline at d4876ef

Every gate in the spec's GATES block, run once on an untouched checkout of `main` at `d4876ef4` (W0's own changes stashed), on 2026-12-02 from 08:17 to 08:21 EST. Machine: macOS, Node 24.22.3 (`.nvmrc`), pnpm 12.25.1 (`packageManager`), Chromium from Playwright 1.65.1. Script: `/Volumes/QNX/work/atelier-ui-w0-gates.sh`; logs in `/Volumes/QNX/work/atelier-ui-w0-logs/`.

## Results at d4876ef

| Gate | Command | Exit | Output tail |
|---|---|---|---|
| Install | `pnpm install --frozen-lockfile` | 0 | `Done in 5m using pnpm v12.25.1` |
| Typecheck | `pnpm typecheck` | 0 | `Tasks: 19 successful, 19 total` |
| Lint | `pnpm lint` | 0 | `Tasks: 19 successful, 19 total` |
| Test | `pnpm test` | **1** | `Failed: storybook#test`; `Test Files 2 failed \| 90 passed (92)`, `Tests 2 failed \| 335 passed (337)`; `Tasks: 15 successful, 19 total` (turbo stopped the other three after the failure) |
| Routes | `pnpm verify:routes` | 0 | `[verify-routes] mobile and web match the registry: 43 live (…), 17 planned` |
| Semantic UI | `pnpm verify:semantic-ui` | 0 | `Semantic UI audit: 1677 source files, 0 raw intrinsic occurrences in 0 files.` |
| Semantic UI, strict | `node tooling/verify-semantic-ui.mjs --strict` | 0 | same line |
| Web build | `pnpm build:web` | 0 | `✓ Compiled successfully in 17.7s`, 160 static pages generated |

`pnpm install` also prints that `@tanstack/react-start`, `@tanstack/react-table`, `payload` and `typegpu` ship agent skills awaiting `pnpm approve`; that is a notice, not a failure.

## The red gate: `storybook#test`

Two Storybook play functions failed, the same two on every run (three runs: the gate run and two reruns of the two files). Neither belongs to the open Square PRs #113 and #114, which touch no story, no select and no wishlist file (`gh pr view <n> --json files`). CI on `main` is green because it runs only three admin story files in this package (`.github/workflows/ci.yml:64`), so the failures never reached it.

| Story | Error | Cause |
|---|---|---|
| `App/Commerce/Product` › Payload Content (`packages/app/screens/roots/ProductScreen.stories.tsx:37`) | `Unable to find an accessible element with the role "combobox" and name /^Upholstery,/`; the only combobox was named `Upholstery` | `ea41ae1c` made `SemanticSelect` lazy-load `VisualSelect` (`packages/ui/SemanticSelect.web.tsx:11`). Until the chunk arrives, the Suspense fallback is a native select labelled by its field label alone. The first story in the file queried synchronously before the chunk loaded; the later stories passed only because the chunk was cached by then. |
| `App/Commerce/Wishlist` › Signed Out (`packages/app/screens/commerce/WishlistScreen.stories.tsx:20`) | `Unable to find an accessible element with the role "heading" and name "Wishlist"`; the heading was `Saved` | `8f702ae6` set the web heading to `wishlistCopy.webTitle` ("Saved", to match the navigation label; `packages/app/screens/commerce/WishlistScreen.tsx:57`). The story still asserted the native title. |

Fixed in this PR, commit `fix(storybook): wait for the lazy picture select and assert the web wishlist title`: the three first combobox queries in `ProductScreen.stories.tsx` use `findByRole`, and the wishlist story asserts `wishlistCopy.webTitle`. After the fix the two files pass (`npx vitest run` on both: `Tests 5 passed (5)`). The full re-run of every gate on the W0 branch is below.

## Results on the W0 branch

Re-run of every gate on `134fe0f2` (the W0 code commits on top of `33850647`, with the W0 docs stashed), 2026-12-02 09:07 to 09:10 EST, same machine and script, logs in `/Volumes/QNX/work/atelier-ui-w0-logs/branch/`.

| Gate | Exit | Output tail |
|---|---|---|
| `pnpm install --frozen-lockfile` | 0 | `Done in 4.1s using pnpm v12.25.1` |
| `pnpm typecheck` | 0 | `Tasks: 19 successful, 19 total` |
| `pnpm lint` | 0 | `Tasks: 19 successful, 19 total` |
| `pnpm test` | 0 | `Tasks: 19 successful, 19 total`; storybook `Test Files 92 passed (92)`, `Tests 337 passed (337)` |
| `pnpm verify:routes` | 0 | `[verify-routes] mobile and web match the registry: 43 live (…), 17 planned` |
| `pnpm verify:semantic-ui` | 0 | `Semantic UI audit: 1677 source files, 0 raw intrinsic occurrences in 0 files.` |
| `node tooling/verify-semantic-ui.mjs --strict` | 0 | same line |
| `pnpm build:web` | 0 | `✓ Compiled successfully in 20.0s` |

An earlier `pnpm lint` on the branch failed in `web:lint` on generated files under `apps/web/.next-3410` and `.next-3411`, the extra production builds this lane made for the sweep; the web ESLint config ignores `.next/` only. The directories were deleted before the run above. Not a repo defect, but W7 should build its sweep server with the default dist directory or delete a custom one before linting.

Not part of the spec's gate list and not run here: `pnpm verify:rive`, the Expo exports and the bundle-size job (CI covers them on the PR).

# ui-web-account handoff (W3)

## Brief

W3 account lane of the ATELIER UI consistency pass. Routes: `/account`, `/account/{sign-in,sign-up,verify-email,forgot-password,reset-password,privacy,membership,membership/plans}`, `/inbox`, `/inbox/[id]`, `/notifications`, `/consultations`, `/consultations/[id]/call`, `/spaces`, `/spaces/[id]`, and the labs routes `/labs`, `/native`, `/hybrid`, `/game`. Rebuilt from `@acme/ui` and `@acme/ui/html` only, through the per-screen sequence (00 Mobbin to 06 critique). Ports 3440 (web) and 9440 (Medusa).

This file was written at merge time by the orchestrator from the lane's commit (`3c48c75f`), its DECISIONS and SKILLS rows and the logs in `/Volumes/QNX/work/atelier-ui-w3acct-logs/`. The lane's own draft lived in a session scratchpad that did not survive.

## Skills ledger

The `ui-web-account` rows in [SKILLS.md](SKILLS.md). Loaded: no-ai-slop, atelier-designer-pro (one critic agent, two rounds), product-decisions (eleven DECISIONS rows), design:design-handoff, vercel:react-best-practices; Meng To `no-ai-design-slop` and `pricing-page` read. Not loaded in this run: design:user-research, design:design-system, design:ux-copy, design:accessibility-review, design:design-critique, frontend-design, impeccable, callstack-react-native-best-practices; the spec's fallbacks were followed instead (SKILLS.md says which). `ecc:react-reviewer` ran on the diff; its findings are in [REVIEW.md](REVIEW.md) and were fixed.

## Changes

Screens (`packages/app/screens`):
- `account/`: AccountScreen, sign-in, sign-up, verify, forgot and reset on kit fields and buttons; `parts.tsx` `ActionButton` is now a thin name over kit `Button` (`primary` solid, `secondary` outline, `quiet` ghost); new `route-button.tsx` (`RouteButton`, solito `Link` with the kit control face) for navigating CTAs shared with native.
- `membership/`: plan card with one plan, one CTA; the local busy spinner removed in favour of the kit button's loading state.
- `inbox/`: InboxScreen, ConversationScreen, ConsultationsScreen, call screens on kit surfaces; `local-state.ts`; Send drops to outline while a quote waits so Accept is the one solid action.
- `roots/RootEmptyState.tsx`: `empty` motif through new `motif-art.tsx` (`MotifArt`), `RouteButton` for the exit.
- `spaces/` and `roots/SpacesScreen.tsx`: room list and editor on the kit; `FloorPlan.tsx` radius.
- Labs (`NativeScreen.tsx`, `ShowcaseScreen.tsx`, `packages/camera/lab-ui.tsx`): kit `Button cut tone="royal"`, rounded panels; decorative glow discs removed.

Kit (`packages/ui`, small): `Button` and `IconButton` load the labs cut face only when `cut` is set; `Image` drops tailwind-variants; `OptionPicker` labels its radiogroup by the legend id.

Web (`apps/web/app/globals.css`): `@source` for `packages/app/spaces`, `exports` and `lighting`, so editor classes such as `lg:flex-col` are generated.

Tooling: `tooling/ui-sweep.account.routes.json`; radius baseline down to the one `packages/ui/cursors/shapes.tsx` entry; colour baseline 96.

Stories fixed at merge (stale since #122, red on main): `roots/ProductScreen.stories.tsx` asserts the `OptionPicker` radiogroup and checked radio in place of the old picture select combobox, and waits for the lazy `WishlistToggle` link with a 5 s timeout; `commerce/WishlistScreen.stories.tsx` waits for the signed-out heading, which appears after the session read settles.

## Commands and results

Environment: `/Volumes/QNX/work/atelier-ui-w0-env.sh` (Node 24, pnpm 12.25.1, TMPDIR and caches on /Volumes/QNX).

| Command | Result |
|---|---|
| `pnpm typecheck` | pass, at merge (`g-tc2.log`) |
| `pnpm lint` | pass, at merge (`g-lint2.log`) |
| `pnpm test` | lane run (`g-test.log`, 13:49): 4 storybook failures in ProductScreen and Wishlist stories; the same 4 fail on main `33ede201`. After the story fixes: pass (`g-test2.log`); full storybook run `Test Files 100 passed (100)`, `Tests 400 passed (400)` |
| `node tooling/verify-semantic-ui.mjs --strict` | pass, "1709 source files, 0 raw intrinsic occurrences in 0 files" |
| `pnpm verify:routes` | pass, 44 live, 17 planned |
| `node tooling/verify-radius.mjs --strict` | 1 finding, `packages/ui/cursors/shapes.tsx:59 rounded-full`, the only baseline entry; no route imports it |
| `pnpm verify:colour` | pass (ratchet), "no new findings; 96 of 96 baseline findings remain" |
| `pnpm build:web` | pass (`g-build.log`) |
| `tooling/ui-sweep.mjs` with `ui-sweep.account.routes.json`, signed-out and signed-in | "240 captures, 0 failed" (`sweep-final.log`) |

Gates other than test, typecheck and lint were not rerun at merge; the only change since the lane's runs is the two story files.

## Bundle sizes

First-load JS against main `355d7fc` (`size-compare.txt`). Every account route is within budget. `/account` has 1,383 B left, which is why the critic's live-dashboard ask was deferred (DECISIONS). Routes over budget on this branch are also over on main: `/immersive` (+8,135 B here, not edited by this lane), `/orders`, `/returns`, `/showroom`, `/products/[slug]/configure`, and three `/labs/directions/*` routes.

## Screenshots

`docs/evidence/ui-pass/visual/after/ui-web-account/` (250 files): `<route>--<state>--<width>--<scheme>.png`, with BEFORE pairs from W0 under `visual/before/`. Full resolution at `/Volumes/QNX/work/atelier-ui-w3acct-visual-full/final/`. Populated inbox, consultation and room states use records created through the app's own endpoints on the lane's database copy (DECISIONS). All are browser renders, not device evidence.

## Open

- `/immersive` orbit rings and `storefront/parts.tsx:60` radius: no W3 lane owns them (DECISIONS, DEFER).
- Inbox quote amounts use a local `formatMoney` in major units: DEFER to the commerce owner.
- `configurator`, `content`, `showroom` and `ar` folders are not in the web `@source` list.

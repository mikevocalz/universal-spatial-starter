# ui-tokens (W1, tokens): handoff

Branch `feat/ui-pass-w1-tokens`, rebased on `origin/main` at `3385064`.

## Brief

Spec decisions 2 (radius scale) and 4 (colour roles), W1 of the ATELIER UI consistency pass:

1. Set the radius scale once in `packages/theme/tokens.ts`, add role aliases, regenerate the CSS with `build-css.mjs`, remove the square `!important` sheet override (F4) and the "The kit is square" comment. No component changes (W2); list what changes visually for W2.
2. Build three colour role maps as theme variants, render them on Home, Product (arc-sofa) and Checkout through the labs direction route at 390 and 1440, light and dark, look at every capture, pick one with `product-decisions` and the `atelier-designer-pro` critique.
3. Prove every text/surface pair in `contrast.ts` and its tests, light and dark; update `docs/design/CONTRAST.md` and `docs/DESIGN_SYSTEM.md`; token diff old → new.
4. Add the radius gate and the colour gate under `tooling/`, wire them into `pnpm check`, record the finding counts and how they become strict.

## Sources read (file + symbol)

- `/Users/mikevocalz/Downloads/ATELIER_UI_CONSISTENCY_PROMPT.md`: F1-F8, decisions 2 and 4, GATES.
- `packages/theme/tokens.ts`: `atelier`, `semantic`, `radius`, `shadows`; `packages/theme/build-css.mjs`: `sharedThemeTokens`, the scheme scopes, the vaul / @expo/ui sheet block.
- `packages/theme/contrast.ts`: `resolveToken`, `flatten`, `measure`, `CONTRACT`, `USAGE`, `FORBIDDEN`; `contrast.test.ts`; `contrast-docs.ts`: `blocks`, `render`; `native-roles.ts`: `MATERIAL_ROLES`; `scheme-scope.test.ts`.
- `docs/design/DIRECTIONS.md`, `docs/design/BRIEF.md`, `docs/design/CONTRAST.md`, `docs/DESIGN_SYSTEM.md`.
- `apps/web/app/labs/directions/[direction]/{layout.tsx,directions.ts,page.tsx,bag/*,products/[slug]/page.tsx}`; `packages/app/screens/labs/directions/{IndexHome,IndexProduct,IndexBag,index-parts,choice}.tsx`.
- `packages/app/screens/commerce/CheckoutScreen.tsx`: `AddressBlock`, `FIELDS`, `Summary`; `commerce/parts.tsx`: `Block`, `PressAction`, `ACTION`; `commerce/address.ts`: `addressProblems`; `storefront/parts.tsx`: `useBagQuote`, `Price`, `directionLinks`; `storefront/copy/{checkout,bag}.ts`.
- `packages/ui/html/elements.web.tsx` (`View` passes `data-*` through).
- `@expo/ui` 58.0.30 `src/web/BottomSheetDialog.tsx`: `styles.sheet` inlines `borderTopLeftRadius: 16`.
- `tooling/verify-semantic-ui.mjs` (mode and self-test pattern the new gates copy); `tooling/shoot-directions.mjs`.
- `packages/app/navigation/registry.ts` and `registry.test.ts`; `tooling/verify-routes.mjs` output.

## Skills ledger

| Skill | Loaded from | Applied to | Artifact |
|---|---|---|---|
| no-ai-slop | `~/.claude/skills/no-ai-slop` (Skill tool) | every doc, comment and commit message in this PR | this file, `ROLE-MAPS.md`, `DESIGN_SYSTEM.md` sections |
| atelier-designer-pro | `~/.claude/skills/atelier-designer-pro` (Skill tool) | three maps on real screens, light and dark, every PNG opened, one pick with a line per loser; dark designed as its own ramp | `docs/design/ui-pass/ROLE-MAPS.md` |
| product-decisions | `~/.claude/skills/product-decisions` (Skill tool) | map pick, keep/strike of the losing maps, labs Checkout, gate mode, night raised step | five rows in `docs/evidence/ui-pass/DECISIONS.md` |
| design:design-system | knowledge-work-plugins design 1.2.0 (Skill tool) | token audit: role table, radius roles, hardcoded-value inventory (the two gates) | `DESIGN_SYSTEM.md` "Semantic roles", "Radius"; gate baselines |
| design:accessibility-review | knowledge-work-plugins design 1.2.0 (Skill tool) | WCAG 2.2 1.4.3 / 1.4.11 on every role pair of every map, focus ring 3:1 on page and on night controls | `CONTRAST.md` "Role maps"; `contrast.test.ts` |
| frontend-design:frontend-design | claude-plugins-official frontend-design 1.1.1 (Skill tool) | refused the warm-cream + terracotta default; one CTA, colour left to the materials | `ROLE-MAPS.md` |
| impeccable | `~/.claude/skills/impeccable` (Skill tool) | Read mode for Operate surfaces (checkout): restraint, one action. The launcher (`scripts/impeccable context`) was not run: this lane edits tokens, not a surface, and the repo has no PRODUCT.md for it to load | `IndexCheckout.tsx` |
| ecc:taste | ecc 2.2.3 (Skill tool) | Its content is a music-video taste system (angelcore palettes, beat math); the one transferable rule, one accent per frame, matches decision 4. Nothing else applied | none |

## Changes

Radius (decision 2)
- `tokens.ts` `radius`: xs 0.125, sm 0.25, md 0.5, lg 0.625rem; xl, 2xl, 3xl, 4xl, card, sheet, soft 0.625rem; full 9999px. New `radiusRoles` (control = md, media = lg, surface = lg) emitted as `--radius-control|media|surface`, and `RADIUS_CEILING_REM`. The "kit is square" comment is replaced.
- `build-css.mjs`: the `border-radius: 0 !important` rules on `[data-vaul-drawer]`, `[data-vaul-handle]` and the `[data-expo-ui-bottom-sheet*]` selectors are removed (F4). Sheet top corners now take `var(--radius-surface)`; this keeps one `!important`, because @expo/ui inlines 16px on its panel, above the ceiling.

Colour (decision 4)
- `tokens.ts`: `atelier` rebuilt around paper, white, stone, ink, line, structure, edge, the hue steps for three maps and a warm charcoal dark ramp. New `neutralRoles`, `roleMaps` (`ink`, `sage`, `walnut`), `ROLE_MAP = 'ink'`; `semantic` spreads the chosen map. `atelier.well` and `atelier.linen` kept for the configurator and room plan.
- `build-css.mjs` writes `role-maps.css` (`[data-role-map=…]` scopes, light and dark); exported as `@acme/theme/role-maps.css`.
- Labs route: `directions.ts` takes `index|ink|sage|walnut`; `layout.tsx` sets `data-role-map` and imports `role-maps.css`; new `checkout/page.tsx` and `IndexCheckout.tsx` (existing `@acme/ui`, `@acme/ui/tw` and commerce parts only; no raw tags). Registry row `labs-directions-checkout` and its test.
- `contrast.ts`: `resolveToken`, `flatten`, `measure` take an optional table; `ROLE_MAP_PAIRS` and `measureRoleMaps()`. `contrast.test.ts`: every map's pairs, the role-separation checks, the radius ceiling. `contrast-docs.ts`: the "Role maps" table in `CONTRAST.md`. Stale `usedAt` lines in `contrast.ts` pointed at the new token lines.
- `packages/payload/src/auth/templates.ts`: mail colours read `semantic` instead of six hex copies of the old palette. `apps/storybook/.storybook/manager.ts`: chrome literals moved to the ink map (it cannot import; it stays in the colour baseline).
- Docs: `DESIGN_SYSTEM.md` (status, principles, `atelier`, semantic roles table and rules, Radius section, colour gate); `CONTRAST.md` (intro, role-map table, regenerated tables); `DIRECTIONS.md` (checkout row, role-map note); new `docs/design/ui-pass/ROLE-MAPS.md`.

Gates
- `tooling/verify-radius.mjs` (`pnpm verify:radius`) and `tooling/verify-colour.mjs` (`pnpm verify:colour`), both in `pnpm check`. Ratchet mode against `tooling/verification/radius-baseline.json` (51 findings) and `colour-baseline.json` (123: 111 hex, 12 `rgb()`/`rgba()`). The shared logic is `tooling/gate-baseline.mjs`: each entry is keyed on path + rule + trimmed line text, so a swapped or moved finding in a baselined file fails as new, and an entry that disappears fails until the baseline is rewritten (debt only goes down). `--strict`, `--write-baseline`, `--self-test`.
- After review of #116 the radius gate also catches quoted, computed and assigned `borderRadius` keys, Tailwind v4 `rounded-(--var)`, `border-radius` inside JS/TS strings, MDX and SVG, and `<rect rx>` in SVG; the per-line `radius: status dot` comment exemption is gone (only Avatar, Switch, StatusDot, LoadingSkeleton and `progress/` files may use `rounded-full`). The colour gate also catches `rgb()`, `rgba()`, `hsl()`, `hsla()`, `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()` and `color()`, and a hex after `/` or `-` (`url('/#fff')`); URL fragments after a word character (`/docs#intro`) and entities (`&#123;`) are not reported. Every case has a self-test. The one tracked SVG (`apps/storybook/public/turborepo-dark.svg`) is scanned and has no findings; there is no `.mdx`.
- `tooling/shoot-role-maps.mjs`: the capture script.

### Token diff (semantic, old `d4876ef` → new)

| Role | Light | Dark |
|---|---|---|
| `bg`, `surface` | #F3F2EE → #F8F7F4 | #121411 → #161714 |
| `surface-raised` | #FFFFFF → #FFFFFF | #1B1E1A → #1F211D |
| `surface-sunken` | #E4E2DC → #E8E5DE | #0B0C0A → #0E0F0D |
| `text` | #1B1E1A → #1A1C19 | #ECEAE4 → #EDEBE5 |
| `text-muted` | #585E55 → #5C6058 | #A3A99E → #A9ADA3 |
| `text-secondary` | #3F453C → #3D413A | #C9CCC2 → #CBCDC4 |
| `text-inverse` | #F7F8F4 → #F8F7F4 | #121411 → #161714 |
| `primary` | #4A5A42 → #1A1C19 | #A9BE9A → #EDEBE5 |
| `primary-pressed` | #3E4C37 → #30332E | #BFD0B2 → #D6D3CA |
| `on-primary` | #F7F8F4 → #F8F7F4 | #121411 → #161714 |
| `cta` | #4F6046 → #1A1C19 | #A9BE9A → #EDEBE5 |
| `cta-pressed` | #3E4C37 → #30332E | #BFD0B2 → #D6D3CA |
| `on-cta` | #F7F8F4 → #F8F7F4 | #121411 → #161714 |
| `accent` | #4A5A42 → #4F6A43 | #B5C9A6 → #A9C49A |
| `accent-pressed` | #3E4C37 → #3E5535 | #BFD0B2 → #BFD3B2 |
| `on-accent` | #F7F8F4 → #F8F7F4 | #121411 → #161714 |
| `focus` | #66795B → #617C54 | #B5C9A6 → #A9C49A |
| `structure` | #4F6046 → #7D796F | #A9BE9A → #7E8278 |
| `border` | #D6D4CC → #DCD8CF | #2E322B → #343730 |
| `border-strong` | #585E55 → #6E6A62 | #8A9184 → #8E9288 |

Status, tone and glow tokens are unchanged.

### Radius diff

| Token | Old | New |
|---|---|---|
| `xs` | 0px | 0.125rem |
| `sm` | 0px | 0.25rem |
| `md` | 0px | 0.5rem |
| `lg` | 0px | 0.625rem |
| `xl`, `2xl`, `3xl`, `4xl`, `card`, `sheet` | 0px | 0.625rem |
| `soft` | 0.625rem | 0.625rem |
| `full` | 9999px | 9999px |
| `control` / `media` / `surface` | (none) | 0.5 / 0.625 / 0.625rem |

### What changes visually now, for W2

The kit hard-codes `rounded-none` on most controls, so the new scale changes few pixels by itself. Classes that now draw a corner where they drew none:

- `packages/ui/CalendarMonthGrid.tsx:42` day cells (`rounded-md`, 8px); its selected day is `bg-primary`, now ink, where the decision wants `accent`.
- `packages/ui/Badge.tsx:37` (`rounded-xs`, 2px).
- `packages/spatial/rive/RivePanelFrame.tsx`, `RiveStage.web.tsx`, `RiveStage.native.tsx` (`rounded-2xl`, now 10px), `packages/camera/lab-ui.tsx`, `packages/ui/cursors/shapes.tsx`, `packages/ui/progress/TurbineLoader.tsx`.
- Bottom sheets on web: vaul and @expo/ui panels get 10px top corners (were forced square).

Colour changes W2 and W3 own:
- `text-accent` is the link colour in 26 places; links become `text` with an underline (accent is selection and focus only).
- `TextField` (`packages/ui/TextField.tsx:43`) and the commerce outline `PressAction` draw edges in `text-muted`; the edge role is `border-strong`.
- Radius gate findings (51) are W2's kit list: 28 `rounded-none`, 20 `rounded-full` outside the four round shapes, 1 `rounded-[4px]` (`NeonCheckbox`), 2 inline `borderRadius: 0` in `packages/commerce/payment`. Run `pnpm verify:radius` for file:line.

## Commands and results

Run on the rebased branch (Node 24.22.3, pnpm 12.25.1; logs outside the repo in `/Volumes/QNX/work/atelier-ui-w1-logs/final/`).

| Command | Result |
|---|---|
| `pnpm install --frozen-lockfile` | pass (`Done in 3.6s using pnpm v12.25.1`) |
| `pnpm typecheck` | pass, 19 of 19 tasks |
| `pnpm lint` | pass, 19 of 19 tasks |
| `pnpm test` | FAIL, 16 of 19 tasks. See below |
| `pnpm --filter @acme/theme test` (in the turbo run) | 825 pass, 0 fail, 1 cancelled (`scheme-scope.test.ts` under turbo load); `node --test scheme-scope.test.ts` alone: 1 pass, 1 skipped (needs a `next build` newer than theme.css) |
| `pnpm --filter @acme/app test` | 123 pass, 0 fail |
| `pnpm --filter @acme/payload test` alone | 339 pass, 0 fail, 3 skipped. In the turbo run its files were cancelled with "Promise resolution is still pending but the event loop has already resolved"; the same suites pass on their own |
| `apps/storybook` `pnpm test` alone | 2 failed of 337: `WishlistScreen.stories.tsx > Signed Out` and `ProductScreen.stories.tsx > Payload Content`. Both fail on `origin/main` 3385064 too (`git switch --detach origin/main`, same commands): Wishlist in the full run, ProductScreen in `npx vitest run ProductScreen.stories` (twice). Pre-existing; this PR changes no story, screen or fetch path they exercise |
| `pnpm verify:semantic-ui` | pass: 1679 source files, 0 raw intrinsic occurrences |
| `pnpm verify:routes` | pass: 44 live, 17 planned |
| `pnpm verify:rive` | pass: 4 artboards |
| `pnpm verify:radius` | pass (ratchet): 51 of 51 baseline findings |
| `pnpm verify:colour` | pass (ratchet): 123 of 123 baseline findings (111 hex, 12 rgb/rgba) |
| `node tooling/verify-radius.mjs --self-test`, `node tooling/verify-colour.mjs --self-test` | pass |
| `node tooling/verify-radius.mjs --strict` | exit 1, 51 findings: expected until W2 |
| `pnpm build:web` | pass |
| `ATELIER_LABS=1 pnpm build` (apps/web) then `node tooling/shoot-role-maps.mjs` | pass, 48 PNGs |
| `node packages/theme/build-css.mjs`, `node packages/theme/contrast-docs.ts` | written; the theme test that compares the docs with the registry passes |

## Screenshots

`docs/evidence/ui-pass/visual/w1-directions/`, 48 PNGs, Playwright Chromium 1.65.1 against `pnpm start` of an `ATELIER_LABS=1` production build:

- `<ink|sage|walnut>-home-<1440|390>-<light|dark>.png` (full page)
- `<map>-product-<1440|390>-<light|dark>.png` (arc-sofa, Sage wool selected, after Add to bag)
- `<map>-checkout-<1440|390>-<light|dark>.png` (three pieces in the bag)
- `<map>-rail-<1440|390>-<light|dark>.png` (material rail: Sage wool selected, keyboard focus on Charcoal felt)

All 48 were opened and read; findings are in `docs/design/ui-pass/ROLE-MAPS.md`. Browser renders, not device evidence.

## NOT VERIFIED

- The real storefront routes (`/home`, `/products/arc-sofa`, `/checkout`) were not shot with the new tokens: they need the Payload and Medusa stack, which was not running. The labs routes render the same Index screens from the seed catalog. W3 shoots the real routes.
- Native (Uniwind) rendering of the new tokens: `theme-native.css` is regenerated and typechecks, but no simulator or device ran (devices are W7).
- The radius on @expo/ui's native sheets (iOS, Android) is set by the platform, not by `theme.css`; not checked.
- The captured CTA on the product page is drawn with the pointer still over it after the click (`hover:opacity-90`), so it shows at 90%.
- One CTA per view on the real routes (see "Follow-up" in `ROLE-MAPS.md`).

## Open questions

None for the orchestrator. Decisions taken in this lane are rows in `docs/evidence/ui-pass/DECISIONS.md`. The strict flips belong to W2 (`verify:radius --strict`) and W3 (`verify:colour --strict`), as recorded there.

# ui-web-purchase handoff (W3, D2 and E11)

## Brief

W3 purchase lane of the ATELIER UI consistency pass, from `COMMON-BRIEF.md`, `W3-BRIEF.md`, the spec (`docs/spec/prompts/ATELIER_UI_CONSISTENCY.md`) and `.claude/agents/ui-web-purchase.md`. Routes: `/bag`, `/checkout`, `/checkout/confirm-order`, `/orders`, `/orders/[id]`, `/track`, `/returns`, rebuilt from `@acme/ui` and `@acme/ui/html` only, through the per-screen sequence (00 Mobbin to 07 review). Specific items: one solid action per checkout step; the summary beside the form from 1024 px and above it on phones; Medusa amounts through one formatter in tabular lining figures; return reasons through the kit `OptionPicker` (list); real populated orders, never faked; the `[data-expo-ui-bottom-sheet-panel]` fill in the theme source; the Stripe Payment Element radius (`controlShape`, 8px) rendered if test keys exist.

## Sources read (file + symbol)

- Spec F1-F8, decisions 1-9, gates, checklist columns; lane file `.claude/agents/ui-web-purchase.md`; handoffs `ui-w0.md` (stack, sweep), `ui-kit-controls.md` (`LOOK_FACE`, `LINK_TEXT`, `OptionPicker`, `controlShape`), `ui-kit-surfaces.md` (sheet handle strip note, `EmptyState` `art`), `DECISIONS.md`.
- Screens before this lane: `packages/app/screens/commerce/parts.tsx` (`ACTION`, `PressAction`, `StateBlock`, `LineThumbnail`), `CheckoutScreen.tsx` (`OptionRow`, `SlotPicker`, `EditLink`), `ConfirmationScreen.tsx`, `OrdersScreen.tsx` (`inMode`, `returnable`, `OrderBlock`), `stripe-element.web.tsx` (`appearance: { theme: 'flat' }`), `packages/app/screens/roots/BagScreen.tsx`, `packages/app/storefront/parts.tsx` (`QuantityStepper`), `storefront/copy/{bag,checkout,orders}.ts`, `storefront/money.ts` (`formatMoney`), `storefront/product-detail.ts` (`moneyFromMedusa`), `storefront/bag.ts` (`commerceClient`, `setCommerceSignedIn`), `account/bag-sign-in.ts` (`useBagSignIn`), `providers/effective-scheme.web.ts` (`useEffectiveScheme`).
- Kit: `packages/ui/Button.tsx`, `LinkButton.tsx` (renders `Link` from `./html`, an anchor), `IconButton.tsx`, `control-look.ts` (`CONTROL_BASE`, `CONTROL_HEIGHT`, `CONTROL_PAD`, `CONTROL_LABEL`, `LOOK_FACE`, `LINK_TEXT`, `FOCUS_RING`), `Card.tsx` (`PageCard`), `EmptyState.tsx`, `LoadingSkeleton.tsx`, `OptionPicker.tsx`, `Select.types.ts` (`SelectOption.disabled`), `StatusDot.tsx`, `elements/Timeline.tsx` and `timeline-model.ts` (`stationStates`), `Collapsible.types.ts`, `KeyValueList.tsx`, `Photo.tsx` (`rounded`), `html/index.tsx` (`Heading`, `Aside`, `DescriptionList`, `Link`), `index.ts` exports, `package.json` exports.
- Commerce: `packages/commerce/storefront/client.ts` (`cart`, `orders.requestReturn`, `ORDER_FIELDS`, `headers`), `checkout-store.ts` (step transitions), `payment/appearance.ts` (`webAppearance`), `package.json` exports.
- Theme: `packages/theme/build-css.mjs` (vaul / @expo/ui block), `tokens.ts` (`semantic['surface-raised']`, `radiusRoles`, `controlShape`).
- Installed sources: `@medusajs/medusa` 2.23.1 `dist/api/store/return-reasons/{route,query-config}.js`, `dist/api/store/returns/validators.js` (`ItemSchema.reason_id`); `@medusajs/js-sdk` `dist/store/index.d.ts` (`deleteLineItem(cartId, lineItemId, query?, headers?)`).
- Mobbin sheets `docs/design/mobbin/{bag,checkout,orders-account,returns}.md`; `atelier-designer-pro` `references/critique.md`.

## Skills ledger

The `ui-web-purchase` rows in [SKILLS.md](SKILLS.md): no-ai-slop, atelier-designer-pro, product-decisions, design:user-research, design:design-handoff, design:design-system, design:ux-copy, design:accessibility-review, design:design-critique, frontend-design, Meng To no-ai-design-slop; impeccable not loaded; ecc:react-review run as the `ecc:react-reviewer` agent.

Subagents run: a fork that stood up the lane's Medusa and created the orders (report checked against `medusa.log` and the captures); a fork that wrote the 00-05 artifacts (spot-checked, one stale prop name corrected); the `ecc:react-reviewer` agent (findings in [REVIEW.md](REVIEW.md)); one store critic agent kept across rounds (06-critique.md).

## Changes

Screens (`packages/app`):
- `screens/commerce/parts.tsx`: `PanelBlock` (kit `Card` + titled block), `SummaryAside` (`Aside` + `Card`, sticky from 1024 px), `ActionLink` (solito `Link` + kit button face), `TextAction` and `ChangeLink` (`LINK_TEXT`), `StateBlock` on kit `EmptyState` with `MOTIF.empty` and an `h2`, `PressAction` now kit `Button`, `amountText`, 4:5 `LineThumbnail` (80 x 100, 48 x 60), `LinesSkeleton` on kit `LoadingSkeleton`. `ACTION` removed (no importer left).
- `screens/roots/BagScreen.tsx`: piece count, hairline lines, summary card beside the lines, one solid "Continue to checkout", Remove as a text link.
- `storefront/parts.tsx` `QuantityStepper`: kit `IconButton` outline (was square pressables).
- `screens/commerce/CheckoutScreen.tsx`: each step a `PanelBlock` with Change links, delivery options and white-glove windows on kit `OptionPicker`, summary with thumbnails, solid Continue / Pay / Place test order, outline Apply.
- `screens/commerce/ConfirmationScreen.tsx`: one card (number, email, lines, totals), solid "See your orders", text link "Back to the shop".
- `screens/commerce/OrdersScreen.tsx`: one `Card` per order with a `StatusDot` status line; detail with a status / placed / total / number `DescriptionList` strip, items card and delivery card; four-stop kit `Timeline` on Track and detail; returns with "Return this piece" (outline) opening Medusa's reasons in an `OptionPicker` (list) and one solid "Request the return". Fix: `setCommerceSignedIn(true)` before the read (the 401 race, DECISIONS).
- `screens/commerce/stripe-element.web.tsx`: `appearance: webAppearance(scheme)` (kit colours, `controlShape` 8px), restyled in place by `AppearanceSync`.
- `storefront/copy/orders.ts`: strip, tracker, returns strings (`stripStatus`, `stripPlaced`, `stripNumber`, `itemsHeading`, `deliveryHeading`, `trackerLabel`, `trackerSteps`, `tracker*Note`, `returnStart`, `returnReasonLabel`, `returnSubmit`, `returnCancel`, `returnPieces`).
- `screens/commerce/CheckoutScreen.stories.tsx`: the finished-address assertion follows the two-line layout.

After critic rounds 1 and 2 (DECISIONS rows, lane ui-web-purchase):
- `parts.tsx` `lineMaterial` / `materialName` match Medusa's `variant_title` to `storefront/materials.ts` `MATERIALS`; `LineThumbnail` draws the material swatch (`swatchImage`) crossing the packshot corner, and the swatch alone in the 4:5 slot when a piece has no packshot.
- Checkout: phone summary opens on its total with "Show the N pieces"; "Continue to payment" when Medusa already holds a method (bug: the chosen option could not be pressed again, so the step never advanced); "Add a promotion code" link; picker legend "Choose how it arrives"; Delivery "Free" at 0; Tax "After your address" until an address exists.
- Orders: returns list only delivered orders; one status vocabulary (Being prepared, Packed, On its way, Delivered); detail opens on "Order N" with `DeliveryFacts` (address, method), price rows and "Return a piece"; no repeated packed line; return rows wrap on phones; "Keep the piece".
- Bag: "Total before delivery and tax", "Priced at checkout", "<unit price> each" under multi-quantity lines.
- Tests: `screens/__native_tests__/{AccountCommerceScreens,CheckoutScreen,BagScreen}.native.test.tsx` and the Checkout and Bag stories follow the new layout.

Commerce (`packages/commerce`): `CART_FIELDS` (`+items.total,+items.subtotal`) on every cart call, so lines show their Medusa totals; `orders.returnReasons()` and `reason_id` on `requestReturn`; `./payment/appearance` export.

Kit (`packages/ui/EmptyState.tsx`, small, DECISIONS): optional `titleLevel` and `titleId`.

Theme (`packages/theme/build-css.mjs`, regenerated `theme.css`): `[data-expo-ui-bottom-sheet-panel] { background-color: var(--color-surface-raised) !important; }`.

Docs: `docs/design/ui-pass/{bag,checkout,confirm-order,orders,order-detail,track,returns}/00-06*.md`; CHECKLIST rows for the seven routes (42 rows); DECISIONS, SKILLS and REVIEW sections.

## Commands and results

Environment: Node 24, pnpm 12.25.1 via `npx -y pnpm@12.25.1` (the `~/Library/pnpm/.tools` shim fails with ENOEXEC, as W2 found), `TMPDIR=/Volumes/QNX/tmp/uss-tmp`, `PLAYWRIGHT_BROWSERS_PATH=/Volumes/QNX/cache/ms-playwright`. Logs in `/Volumes/QNX/work/w3buy-stack/`.

| Command | Result |
|---|---|
| `pnpm install --frozen-lockfile` | pass, "Done in 8m 55.8s using pnpm v12.25.1" |
| `pnpm typecheck` | pass, "Tasks: 19 successful, 19 total" |
| `pnpm lint` | pass, 19 of 19; 1 warning in `packages/ui/scheduling/AdminSchedule.tsx:7` (`import/first`), not touched here, same as W2 |
| `pnpm test` | run 1: `storybook#test` 1 failure (`CheckoutScreen.stories.tsx > Delivery Step With White Glove`, the old one-line address assertion), fixed. Run 2: `@acme/app#test` `test:native` 2 failures (`AccountCommerceScreens`, `CheckoutScreen` native tests asserting the old layout), fixed; `test:native` then `Tests: 24 passed, 24 total`. Run 3 (after round 2 code): pass, "Tasks: 19 successful, 19 total", storybook `Test Files 100 passed (100)`, `Tests 400 passed (400)`. After round 3 code: `test:native` `Tests: 24 passed, 24 total`; lane stories `Test Files 5 passed (5)`, `Tests 14 passed (14)`; final `pnpm test --force` on `5ed2af8d`: pass, "Tasks: 19 successful, 19 total", "Cached: 0 cached, 19 total"; storybook `Test Files 100 passed (100)`, `Tests 400 passed (400)`; app native `Tests: 24 passed, 24 total`; medusa `Tests: 89 passed, 89 total` |
| `pnpm verify:semantic-ui` | pass, "1698 source files, 0 raw intrinsic occurrences in 0 files"; `node tooling/verify-semantic-ui.mjs --strict` same |
| `pnpm verify:routes` | pass, 44 live, 17 planned |
| `pnpm verify:radius` | pass (ratchet), "no new findings; 10 of 10 baseline findings remain" (none of the 10 is in this lane's files) |
| `pnpm verify:colour` | pass (ratchet), "no new findings; 98 of 98 baseline findings remain" |
| `pnpm build:web` | pass (final run on `5ed2af8d`) |
| `node scripts/next.mjs build` (apps/web, lane env) | 0, three builds during the lane |
| Cart fields probe (python against :9430) | default cart: 44 keys, `items[0].total` None; with `fields=+items.total,+items.subtotal`: 44 keys, `total` 3495 |
| `tooling/ui-sweep.mjs --routes <lane list> --base http://localhost:3430 --states signed-out,signed-in` | "132 captures, 0 failed"; every capture: one `main`, no horizontal overflow, 0 console errors, HTTP 200 |
| Flow script (checkout steps, test order, returns picker) | order 6 placed through the checkout UI with `pp_system_default`; 3 of 4 returns runs captured, the fourth hit Better Auth's sign-in rate limit (429) |

Local stack: Postgres :54329 (left running for the other W3 lanes); databases `atelier_w3buy_payload`, `atelier_w3buy_medusa` (copies of `atelier_uiw0_*`); Medusa :9430; web `next start -p 3430`. Orders: 2 placed, 3 packed, 4 shipped with UPS tracking, 5 delivered, all via the store API as the storefront does; packed, shipped and delivered set through the admin API; 6 placed through the checkout UI. Four return reasons created through `POST /admin/return-reasons` in the copy only.

## Screenshots

`docs/evidence/ui-pass/visual/after/ui-web-purchase/` (390 captures at full width; 768 and 1440 halved and palette-quantised, as W0 did; full resolution at `/Volumes/QNX/work/w3buy-stack/after-full/`):
- `<route id>--<state>--<width>--<scheme>.png` for bag, checkout, checkout-confirm-order, orders, order-detail (missing id), order-detail-2..5 (real orders), track, returns; `manifest.json`.
- `flow/`: `checkout-step-{address,delivery,payment}--{1440--light,390--dark}`, `confirm-order-populated--{390,768,1440}--{light,dark}`, `returns-reason-{open,focus}--*`.
- `sheet/bottomsheet-open--{390,1024}--{light,dark}.png`: kit BottomSheet `Open` story with the theme fix; computed panel fill `rgb(255, 255, 255)` light, `rgb(31, 33, 29)` dark (`surface-raised`), handle strip no longer a separate band.
BEFORE pairs: `docs/evidence/ui-pass/visual/before/<same id>--*.png` (W0). Every capture was opened. All are browser renders, not device evidence.

## NOT VERIFIED items

- Critic jury gate: not passed after three rounds. Scores by round: 6/6/4/6, 6/7/4/7, 7/8/5/8 (Design/Usability/Creativity/Content). Open in this lane: phone bag action below the first viewport (line 3), uncaptured loading, failed-load, offline, white-glove-unavailable and payment-failed states (line 12), chip size and bag thumbnail width (Design), a confirmation composition (Creativity). The critic no longer disputes any decline. Lines 2 (shell footer, eyebrow, paper ground), 13 (320, foldable, native) and 14 (web vitals) are outside what this lane shot or owns.
- Stripe Payment Element with the token appearance (8px `controlShape`): no Stripe test keys in any env file (names searched, values never read). The code path is wired; the render is not seen.
- Payment failure, paid-not-placed and the 3-D Secure return: need Stripe.
- Bag error state and orders empty state for an account with no orders: not captured.
- Keyboard path on every route except returns (reason picker arrow key and ring captured).
- Screen reader runs (VoiceOver, NVDA): none.
- A submitted return (the order stays returnable for later lanes); the request path is unchanged apart from `reason_id`.
- Copy matches COPY.md: new keys live in `storefront/copy/orders.ts`; COPY.md is the W6 copy lane's.
- Web vitals on these routes: not measured.
- Mobile (W4) and devices (W7): not run.

## Open questions

None for the owner. For other lanes:
- Kit lane: give `LinkButton` a router-aware link (solito) so screens stop composing `ActionLink`; the kit `EmptyState` `titleLevel` addition is in this PR.
- Assets: packshots for Quarry Side Table, Mesa Coffee Table and Loom Ottoman (their lines show the material swatch until then).
- Kit lane: `Timeline` rings the current stop in `accent`, a third job for the selection colour (critic line 7).
- Shop lane: a variant-to-material function, so `lineMaterial` stops matching by name.
- Medusa seed (`apps/medusa/src/scripts`): seed return reasons, so a fresh stack offers them.
- Shell: a "commerce session ready" signal from `account/bag-sign-in.ts` would let `OrdersScreen` drop its own `setCommerceSignedIn(true)`.

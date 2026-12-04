# Lazy shared Kinetrell browser driver

Starter main `33ede201` and the #113 merge check had 21 byte-identical route
budget failures. The [main build](https://github.com/mikevocalz/universal-spatial-starter/actions/runs/46939947820/job/143678547504) already contained the regression.

The Turbopack module graph traced the new GSAP initial chunk to
`OrdersScreen → Timeline → kinetic.web → kinetrell/web/gsap` and also
`commerce/parts → EmptyState → motion → kinetic.web`. The website Lenis driver
was already lazy. The web kit now loads the same GSAP adapter when committed
targets are present and reuses it across consumers. Unmount and target
replacement cancel outstanding callbacks. Server markup and the native
adapter are unchanged.

Matched local Next 16.4.6 production build results, using the repository's
`web-sizes.mjs` CI measurement. Both runs needed the same temporary local
workaround for Turbopack's Viro WASM directory resolution; no Viro dependency
or build config changes ship in this branch.

| Route | Before gzip bytes | After gzip bytes | Saved |
| --- | ---: | ---: | ---: |
| `/orders`, `/orders/[id]`, `/track`, `/returns` | 339,684 | 294,113 | 45,571 |
| `/bag` | 318,457 | 272,888 | 45,569 |
| `/checkout` | 328,103 | 282,540 | 45,563 |
| `/wishlist` | 330,143 | 284,584 | 45,559 |
| `/account/square` | 338,280 | 292,710 | 45,570 |

Twelve routes saved more than 45 KB. The existing limits are unchanged,
and 21 routes still exceed them. Chromium signed-out orders rendered and
hydrated, motion settled with and without reduced motion, and the sign-in link
remained valid. All 343 kit tests, package typecheck and targeted ESLint passed.
No provider account or physical device was used.

Skills used: vendored codebase-design for the shared driver seam;
the repository's Kinetrell integration guide for the single-ticker and
reduced-motion contract; no-ai-slop for evidence/source review.

## Typography merge follow-up

The production module graph also showed repeated imports of the generic
Tailwind Variants configuration engine for the six typography recipes. Those
recipes only extend the font-size group. They now give the standard merge
engine an explicit length hint for the theme's size tokens and restore the
original tokens after conflict resolution. The selected classes and their
color precedence do not change.

Differential tests compare **every** theme size against the previous engine,
including responsive, arbitrary, important, slash and slot overrides.
With the same local build workaround, this saved another 10,371 bytes on
`/orders` (294,113 → 283,742), 10,580 on `/game` (329,870 → 319,290),
and 10,905 on `/showroom/[slug]` (277,197 → 266,292).
No dependencies, generated browser config or budget limits changed. The
original 21 routes are still over their limits; the savings are not a claimed
full gate fix.

## Web order-tool split

The browser now keeps the private orders, tracking and returns tools behind
the existing customer session. The pending and signed-out screens are
unchanged. Native still imports the original screen. Chromium exercised the
local mounted order list, detail, tracking and returns routes with a synthetic
customer and intercepted requests only. Every order read used that fixture's
commerce bearer token. The signed-out fixture made no Medusa calls.

The four order routes each fell another 11,581 gzip bytes to 272,161,
for a total reduction of 67,523 bytes from main. Chunk regrouping increased
showroom detail by 1,003 bytes versus the previous change, although it remains
9,924 bytes smaller than main. The 21 existing route gates remain red and
budget values are untouched.

Reproduce the browser fixture with `node tooling/verify-web-orders-browser.mjs <local-production-origin>`
after starting the web build with default Medusa environment values. The
script blocks other origins and does not need real credentials.

## Shared commerce empty states

Web commerce uses the kit's existing lazy empty state, including the same
illustration, copy, semantic heading and action. Empty order status, missing
confirmation and guest bag/checkout conditions are only known after resolving
browser state. The native fork keeps the original immediate component.

The next matched build brought four routes under their unchanged budgets:

| Route | Gzip bytes | Budget |
| --- | ---: | ---: |
| `/bag` | 251,889 | 255,531 |
| `/checkout` | 261,663 | 267,124 |
| `/checkout/confirm-order` | 247,427 | 254,037 |
| `/labs/directions/[direction]/checkout` | 243,686 | 254,037 |

Orders, tracking, returns and detail are 258,238 bytes each (81,446 less than
main). Seventeen routes still exceed budget. Chromium verified the real route
shells for signed-out orders, an empty bag and checkout, and missing order
confirmation, plus four signed-in order routes with synthetic data.

## Catalog search

The catalog does not opt into the kit search field's debounce, but its first
load still contained the React Pacer adapter and its dependencies. The field
now uses a small trailing timer for consumers that opt in. Immediate echo
and submission are unchanged. Clearing, an external reset, and unmount
cancel queued input so old text cannot reappear.

In the matched production build, Search fell from 225,877 to 222,001 gzip
bytes (−3,876) and Shop from 225,868 to 221,989 (−3,879). Both still exceed
their existing limits. Chromium verified the real Search screen, instant
echo, keyboard submit, no-match state and clearing with intercepted catalog
responses. The full 347 UI tests, package typecheck and targeted lint passed.

## Showroom room cards

The Showroom already reads room rows after hydration. On web it now loads
the room cards and their image metadata only when that read returns rows.
The same skeleton covers both waits. Card markup, responsive image source,
tour link, empty state and error/retry are unchanged. Native still imports
the cards immediately.

In the matched production build, Showroom fell from 239,684 to 223,874
gzip bytes (−15,810; the unchanged limit is 218,979). Seventeen routes still
exceed their budgets. No claim is made for deferred total bytes or real CMS
latency. Chromium verified the loading skeleton, image decode, tour href,
empty state and retry with an intercepted CMS response. Run the fixture
with `node tooling/verify-web-showroom-browser.mjs <local-production-origin>`.
App typecheck, targeted lint and all 124 app Node tests passed.

## Showroom first-paint skeleton

The responsive Showroom uses two static media-shaped placeholders. It now
imports that same UI-kit face directly and its retry panel independently of
the generic CMS page skeleton. The prior bundle contained the full skeleton's
optional neon motion and Tailwind variant-merging machinery. The static
geometry, semantic color, hidden placeholders and busy container are unchanged.

Against the same production build settings at ef71c9cd, Showroom fell from
223,874 to 205,237 gzip bytes (−18,637; unchanged limit 218,979). No other route
crossed its budget. Paired Chromium checked equal computed geometry, color,
and corner radius at 390px and 1440px, then exercised the same error/retry,
decoded room image, tour href and empty state with synthetic CMS responses.

## Shared storefront scroller

The Turbopack module graph showed `WebShell → @acme/ui/tw → RNW ScrollView`
as well as independent route references to the same primitive entry. Splitting
only `StorefrontPage` saved 114 gzip bytes on Notifications. Moving the RNW
scroller into its own UI-kit leaf removes it from the routes that don't scroll
inside a component. The original named import from `@acme/ui/tw` still works;
actual scrolling surfaces import the same component, with the same native
props, directly. Native storefront uses its original inner scroller; web still
uses document flow.

Matched production builds put Notifications at 192,990 gzip bytes (−3,131,
below its unchanged 194,377 limit). Orders, Search, Shop, Showroom and Wishlist
each dropped approximately 3.1 kB. No previously passing route became
over-budget; thirteen routes remain over. Paired Chromium checked SSR headings,
rendered geometry, the largest painted text element, document scrolling,
keyboard navigation to Shop and history restoration at 390 and 1440 pixels.

## Commerce authentication and loading surface

The shared commerce parts module brought card imagery, order amounts and the
optional neon skeleton styling into the private order screens before the
customer session resolved. The order gate now imports the same screen frame,
accessible state, action link and six static loading shapes from a dedicated
surface leaf. Actual order screens and other commerce modules still use the
same row components, and the native frame is unchanged.

Matched production gzip: /orders, /track and /returns 255,197 → 214,627
bytes; /orders/[id] 255,219 → 214,650 bytes. All four are below their unchanged
limits, and no previously passing route crossed its limit. Paired Chromium
verified identical loading block color, radius and geometry at 390 and 1440
while the session was pending. The existing order-browser fixture verified
that signed-out requests do not call commerce, signed-in list/detail/track/
returns carry the synthetic owner's bearer token, and checkout/bag/confirmation
retain their signed-out states.

## Fixed-layout catalog search

Shop and Search use the same semantic kit field, interaction hook, and clear
action as the styled SearchBar. The catalog passes a fixed fill layout and
needs neither the arbitrary class merger nor the neon styling table. The
existing styled component keeps its synchronous default, custom class
override, and neon presets.

Matched first-load gzip: Shop 218,913 → 200,693 (passes the unchanged 217,036
cap), Search 218,926 → 200,715 (still over its 194,399 cap). Paired Chromium
found identical input geometry and appearance and verified immediate typing,
keyboard submission, the no-match state, clear/reset, category and sort, and
product links. Local Storybook verified that a conflicting caller class still
wins and all five neon fields retain their colors and clear control.

## Studio+ configurator boundary

The page layout loaded MembershipProvider with the initial web route even
though only the existing lazy Studio+ lighting and design-sheet sections
consume it. The web provider now lives inside that existing section entry;
native keeps its existing app-root provider. The configurator route, metadata,
Three scene, material selector and bag action are unchanged.

Matched first-load gzip: /products/[slug]/configure 279,052 → 259,470 bytes
(−19,582; passes the unchanged 272,519 cap). No other static route's bytes
changed. Paired Chromium confirmed identical seed page title, decoded local
fixture model and canvas, material selection, available bag action and
standard export controls. Synthetic member/non-member server answers both
match baseline; premium light controls and high-resolution export remain
locked when denied, and the verified member can turn lighting on and off.


## Saved wishlist rows

The production Wishlist client referenced its saved-row product mapper, media, and
pricing before the account and saved product list had resolved. Defer just that
row renderer on web; the native import remains synchronous. Session reads,
wishlist loading/retries, mutations, product order, pending/empty states, and
initial page markup stay on the original path.

The matched local production build moves Wishlist from **254,081 to 215,796
gzip bytes**, below its unchanged **240,444-byte limit**. The paired local
Chromium regression (`tooling/verify-web-wishlist-browser.mjs`) exercises sign-in
and product links, failed-load retry, current and discontinued items, and
keyboard removal back to an empty list at mobile and desktop widths. No fixture
requests go to production.


## Lazy Orbit Lab and coherent Viro asset family

The Immersive route loads its existing Viro preview when Orbit Lab opens, not
with the closed stage. Native still loads its original scene navigator
synchronously. The lockfile-pinned web renderer has an Orbit-only generated
asset path containing one matched JS/WASM/data family and its licenses. The
existing product preview still receives the original fork family unchanged.
The Expo web export check compares the complete Orbit asset directory.

Matched Next 16.4.6 production builds reduced Immersive from **266,453 to
232,458 gzip bytes**, below its unchanged **245,807-byte limit**. At 390 and
1440 px, local Chromium plus software WebGL opened Orbit by keyboard and did
not request Viro while closed. A real pointer click on the rendered, moving
mesh reached the WASM click callback in scene coordinates and changed its
material from blue to silver. Closing restored the existing stage, it
reopened and closed again, and no page errors occurred. The browser used the
actual versioned served files; the probe observed the original JavaScript
callback and checked the exact published WASM and data payload hashes.
Asset generation was idempotent and the original legacy URL still served
byte-identical fork artifacts. This was local browser validation, not a
physical headset test.

## After merging main 1a4b59d9

Main's purchase pass added the delivery promise, the tracker timeline and
the large packshot to the order confirmation. With them, the merged branch
put `/checkout/confirm-order` at 261,184 gzip bytes, 7,147 over its
254,037-byte budget. The receipt body (`confirmed-order-content.tsx`) now
loads on web after the order resolves, behind the same placing skeleton the
page already shows; native imports it directly. That route measured 219,910.

The search field keeps main's lazy labs face. The kit field, with or without
`debounceMs`, renders from `search-bar-field.tsx` and its tested trailing
debounce; `search-bar-extended.tsx` now holds only the neon face, so
`@tanstack/react-pacer` no longer loads with it.

Measured locally on macOS with the CI commands
(`NEXT_DIST_DIR=.next-size node scripts/next.mjs build`, `web-sizes.mjs`,
`check-budgets.py`): every web route is within its budget and no budget
changed. The native rows in that local check came from main's CI artifacts;
CI measures this branch's own native bundles. A clean clone
built without any local Viro workaround: main now generates
`apps/*/public/viro/` at postinstall, including the Orbit asset family.

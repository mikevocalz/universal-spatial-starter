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

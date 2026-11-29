# W1b motion: bundle sizes

Gate run on `77155fc` (the branch after merging main at `7af73ee`) (macOS, `/Volumes/QNX/work/atelier-w1m-gates.sh`, the same commands as the CI `bundle-size` jobs), checked with `docs/perf/scripts/check-budgets.py` against `docs/perf/budgets.json`. No budget changed.

| Target | Metric | main `222d410` | This PR | Budget | Result |
| --- | --- | ---: | ---: | ---: | --- |
| web `/` | first-load JS gzip | 234,292 | 236,185 | 239,004 | PASS |
| web `/_not-found` | first-load JS gzip | 186,291 | 186,726 | 189,762 | PASS |
| web `/game` | first-load JS gzip | 308,584 | 309,019 | 315,720 | PASS |
| web `/hybrid` | first-load JS gzip | 393,250 | 393,685 | 402,928 | PASS |
| web `/immersive` | first-load JS gzip | 233,633 | 234,069 | 238,520 | PASS |
| web `/native` | first-load JS gzip | 217,954 | 218,389 | 222,372 | PASS |
| web `/labs/directions/*` (3 routes, from #41) | first-load JS gzip | not on `222d410` | 223,001 | 238,762 (median) | PASS |
| ios | Hermes .hbc bytes | not measured | 5,046,408 | 5,253,992 | PASS |
| android | Hermes .hbc bytes | not measured | 5,309,164 | 5,437,349 | PASS |
| storybook | all JS gzip | not measured | 2,859,889 | 2,872,753 | PASS |

The main column is a `next build` of `222d410` (this lane's starting point) measured with `web-sizes.mjs`. Main has since moved to `7af73ee` (#38 to #41), which this branch includes; that base was not measured separately, so part of each route's growth over `222d410` belongs to those PRs.

## Where the bytes went

The first build of this lane put `/` at 242,323, 3,319 over budget. Two causes, both fixed instead of raising the budget:

1. **Lenis on first load: 6,123 B gzip** (Lenis 1.3.29 `dist/lenis.mjs`, minified and gzipped with esbuild). `SmoothScrollArea` now imports `kinetrell/web/lenis` and `kinetrell/web/gsap-lenis` after hydration, so Lenis ships as its own 6,950 B chunk that is not part of first-load JS. The page scrolls natively until it arrives.
2. **Every recipe's timeline on every page.** `grammar.ts` compiled all motions into one object at module scope; the calls had side effects as far as the bundler knew, so `/` carried the drawer, disclosure, swatch, material and shared-element definitions. Each definition and compiled motion is now its own export marked `/*#__PURE__*/`, and a page keeps only what it renders.

Measured on `10770f8`, before main's #41 came in, `/` was 235,950: +1,658 B gzip over `222d410`, of which about 1,400 B was route code (`SmoothScrollArea`, `ScrollHero`, the hero and scroll-hero definitions, the Kinetrell Lenis glue) and about 200 B is the shared chunk every route also grew by (the `kineticMotion` token object in `@acme/theme`).

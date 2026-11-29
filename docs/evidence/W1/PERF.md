# W1 design directions: performance

Lighthouse 13.6.0, mobile form factor, default simulated throttling (Slow 4G: 150 ms RTT, 1.6 Mbps; 4x CPU), on a production build served by `next start` with `ATELIER_LABS=1`. Each page is a navigation (LCP, CLS, TBT) followed by a timespan in which the script makes the page's own interactions (INP): on home, choose Sage wool then "Show every piece"; on the product page, choose Sage wool, then Charcoal felt, then Add to bag. Script: `tooling/lighthouse-directions.mjs`. Per-page JSON: `docs/evidence/W1/lighthouse/`.

The machine was shared with another lane's Hermes build during these runs (load average 4 to 6, `hermesc` at 98% CPU), so TBT varied by a factor of 40 on the same page. Index, the chosen direction, was run three times per page; the table gives the median run by LCP and the median INP. Plinth and Evening were run once.

## Results

| Direction | Page | Runs | LCP (ms) | CLS | INP (ms) | TBT (ms) | Perf | A11y |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Index | home | 3 | 3,860 | 0 | 52 | 144 | 87 | 100 |
| Index | product | 3 | 3,604 | 0.003 | 40 | 35 | 90 | 100 |
| Evening | home | 1 | 3,359 | 0 | n/a | 429 | 82 | 100 |
| Evening | product | 1 | 1,989 | 0 | 28 | 528 | 86 | 100 |
| Plinth | home | 1 | 4,183 | 0 | n/a | 1,145 | 63 | 100 |
| Plinth | product | 1 | 3,774 | 0 | 347 | 2,355 | 57 | 100 |

Evening and Plinth home have no material control, so their timespans had no interaction and no INP.

## W1 web-vitals gate for Index

| Metric | Gate | Home | Product | Status |
| --- | --- | ---: | ---: | --- |
| LCP | ≤ 2,500 ms | 3,860 | 3,604 | FAIL (simulated) |
| INP | ≤ 200 ms | 52 | 40 | PASS |
| CLS | ≤ 0.1 | 0 | 0.003 | PASS |

## Why LCP fails, traced

The LCP element is a photograph (the home hero, the product packshot). Each step below changed one thing and re-measured:

1. **Lazy LCP image.** Index home's LCP on a phone was the first packshot, rendered `loading="lazy"`. Making it eager did not move simulated LCP (4,439 ms), so it was not the cause on its own.
2. **Every direction's fonts preloaded on every page.** The shared layout imports all four direction faces through `next/font`, and Next preloads every font in a route's graph: about 190 KiB at High priority ahead of the photo. Turning preload off for the direction faces (`apps/web/app/labs/directions/fonts.ts`) took Index home from 4,439 to 2,213 ms in that run.
3. **Next 16's `priority` only adds a preload link**, which Chromium fetched at Low priority. `Photo` now sets `loading="eager"` and `fetchPriority="high"` on the LCP photo, as Next's `image.md` asks under `preload`.
4. **What remains is bytes before the paint.** Blocking every `.woff2` in the same run cut product LCP from 4,106 to 3,353 ms (512 to 351 KiB). The rest is the route's first-load JS, about 230 KiB of the same React Native Web runtime every starter route carries. With DevTools applied throttling (the same Slow 4G and 4x CPU, measured instead of simulated) product LCP is 1,532 ms with CLS 0.

Simulated throttling charges every request that starts before the LCP paint, so the starter's two preloaded faces (Archivo Black and Space Grotesk, 73 KiB, from the root layout) count against a page that never draws them. W1 part 3 replaces them with Index's single family, preloaded once, which removes about 160 KiB of the font cost measured in step 4. That PR re-measures, and the gate stays FAIL here until a simulated run passes.

## Bundle budgets

The direction routes are behind `labs`. In a production build without `ATELIER_LABS=1` they render not-found, so CI's bundle job measures them as such. Hermes `.hbc` and Storybook budgets: CI on this PR.

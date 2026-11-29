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

## W1 part 3 re-measure (Index on the app tokens and Archivo)

Archivo and Archivo Expanded (35 KiB woff2 each) replaced Archivo Black and Space Grotesk (73 KiB) in the root layout, and the direction routes no longer load faces of their own. Same method, median of three, same shared machine (load average about 5).

| Page | LCP (ms), runs | Median LCP | CLS | INP (ms) | Perf | A11y |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Index home | 4,444 / 3,539 / 2,909 | 3,539 | 0 | 45 | 87 | 100 |
| Index product | 2,808 / 2,859 / 2,710 | 2,808 | 0 | 33 | 94 | 100 |

| Metric | Gate | Home | Product | Status |
| --- | --- | ---: | ---: | --- |
| LCP | ≤ 2,500 ms | 3,539 | 2,808 | FAIL (simulated); product is 308 ms over |
| INP | ≤ 200 ms | 45 | 33 | PASS |
| CLS | ≤ 0.1 | 0 | 0 | PASS |

Product LCP fell 796 ms. What remains is the route's first-load JS ahead of the photo under simulated throttling (step 4 above); with DevTools applied throttling the product page measured 1,532 ms on the part 2 build. The first-load JS is the React Native Web runtime and starter shell every route carries; cutting it is the bundle work in `docs/perf/`, not a W1 token change, so this gate stays FAIL with that cause.

## Gate re-measure: storefront first-load cut (PR #46)

What moved out of what the storefront loads before the photo, measured on the production build (`ATELIER_LABS=1`, `next start`) and by CI's bundle-size job (`docs/perf/budgets.json` now has budgets for all three storefront routes):

| Route | First-load JS gzip, main (CI) | After (CI) | Change |
| --- | ---: | ---: | ---: |
| Home `/labs/directions/[direction]` | 218,299 | 194,054 | −24,245 |
| Product `…/products/[slug]` | 218,299 | 190,161 | −28,138 |
| Bag `…/bag` | 218,299 | 188,991 | −29,308 |
| `/_not-found` | 186,977 | 135,451 | −51,526 |
| Starter `/` | 236,436 | 236,826 | +390 |

| Request ahead of LCP (product page) | Before | After |
| --- | ---: | ---: |
| HTML document (gzip) | 57.7 KB | 6.2 KB |
| Stylesheet | inlined (three copies) | 6.2 KB linked, plus 0.8 KB of `@font-face` |
| Fonts | 71 KB preloaded at High | requested when text first lays out |
| Swatch chip on the packshot | 28 KB (`w=384`) | 13 KB (`w=256`, real `sizes`) |
| Photos | WebP | AVIF first |

1. **Starter shell out of the storefront.** The five starter routes moved into the `(starter)` route group; its layout holds `AppShell` (drawer, rail, tab bar, `lucide-react` icons, the nav registry, the camera-lab store) and `nextjs-toploader`. Storefront routes sit outside it.
2. **One client module per screen.** `MaterialIndex.tsx` became `IndexHome`, `IndexProduct` and `IndexBag`. The server pages pass catalog rows as props. `MATERIALS` (`storefront/materials.ts`) and `formatDimensions` (`storefront/dimensions.ts`) no longer sit in `catalog.ts`, so no client bundle imports the 50-product seed (5.3 KB compressed). Copy is one module per screen (`storefront/copy/{home,product,bag}.ts`).
3. **CSS.** With `experimental.inlineCss`, Next wrote the 107 KB stylesheet into every page three times: one `<style>` and two copies in the RSC payload (`next/dist/server/app-render/render-css-resource.js` serializes the inlined `<style>` for hydration). That was about 45 KB of the 56–61 KB gzip document. `inlineCss` is off. The storefront also has its own sheet, `apps/web/app/labs/storefront.css`: Tailwind scans only the storefront screens and the `@acme/ui` parts they render, 32 KB raw instead of 132 KB. Shared base rules moved to `app/base.css`; the starter keeps `globals.css`.
4. **Fonts not preloaded** (`app/fonts.ts`), with next/font's size-adjusted fallback holding layout. CLS stayed 0 in every run.
5. **AVIF** in `next.config.ts` `images.formats`.

Tried and reverted: `decoding="sync"` on the LCP photo (no change), and inline CSS after the split (home 2,785 / product 2,484 ms median of five, against linked 2,631 / 2,963 in the same conditions).

### Lighthouse, simulated mobile, median of five per batch

Same method as above (`tooling/lighthouse-directions.mjs` settings, navigation only), Lighthouse 13.6.0, Chrome for Testing 1255. "Before" is main at `5f905cb` on the same machine.

The machine was not idle. `dasd` held about 1.8 cores the whole session, Spotlight was indexing `/Volumes/QNX`, and other Claude sessions were running. Load average was 5–9 with no build running; each batch's load is listed.

| Build | Load | Home runs (ms) | Home median | Product runs (ms) | Product median |
| --- | --- | --- | ---: | --- | ---: |
| main (before) | 4.8 | 3,344 / 3,019 / 3,727 | 3,344 | 3,418 / 3,413 / 2,860 | 3,413 |
| PR, before the CSS split | 6.0 | 3,197 / 2,438 / 2,412 / 2,411 / 2,106 | 2,412 | 2,258 / 3,044 / 3,039 / 2,331 / 3,036 | 3,036 |
| PR, before the CSS split | 6.0 | | | 3,044 / 2,332 / 2,333 / 1,956 / 3,043 | 2,333 |
| PR, final | 8.3 | 3,198 / 2,034 / 2,336 / 2,631 / 3,266 | 2,631 | 2,981 / 2,483 / 2,963 / 1,882 / 3,014 | 2,963 |
| PR, final | 9.2 | 3,429 / 3,476 / 2,708 / 2,429 / 2,724 | 2,724 | 2,335 / 2,112 / 2,944 / 2,332 / 2,973 | 2,335 |

CLS 0 and TBT under 100 ms in every PR run (one 703 ms outlier while a build ran). INP is unchanged by this PR: no interaction code moved.

### Why the runs split into two groups

Every product run falls near 2.3 s or near 3.0 s. Lantern estimates LCP from the trace it records unthrottled. Its pessimistic graph (`@paulirish/trace_engine/models/trace/lantern/metrics/LargestContentfulPaint.js`) includes every CPU task that ran before the observed LCP paint.

- **Fast runs:** the photo paints (observed 41 ms) before the async Next chunks are evaluated.
- **Slow runs:** the stylesheet lands at 47 ms, the chunks arrive at 48–61 ms and are evaluated before the first frame (paint at 69–135 ms). Lantern then charges all 190 KB of JS and its evaluation (×4 CPU) to LCP. The same 28 requests and 315 KB come before LCP in both groups. Only the order of paint and evaluation differs, and that depends on main-thread contention on the test machine.

### Gate status

| Metric | Gate | Home | Product | Status |
| --- | --- | ---: | ---: | --- |
| LCP | ≤ 2,500 ms | 2,631–2,724 | 2,335–2,963 | FAIL: under 2,500 in some five-run batches, not all; median of the final two batches is over |
| INP | ≤ 200 ms | 45 | 33 | PASS (unchanged, W1 part 3) |
| CLS | ≤ 0.1 | 0 | 0 | PASS |

The first-load cut is real and holds in CI. The gate stays FAIL until a batch on a quiet machine passes, or until the hydration JS (190 KB, 135 KB of which is Next and React DOM) stops arriving before the first frame.

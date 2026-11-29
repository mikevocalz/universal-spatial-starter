## Accessibility audit: Index storefront (home, product page, bag)

**Standard:** WCAG 2.2 AA | **Date:** 2026-11-29 | **Build:** production, `ATELIER_LABS=1`, Chromium 1255 via Playwright

### Summary

**Issues found:** 2 | **Critical:** 0 | **Major:** 1 | **Minor:** 1. Lighthouse accessibility: 100 on all six home and product runs (`docs/evidence/W1/lighthouse/`). Automated checks catch a fraction of issues; screen-reader passes on VoiceOver and TalkBack are NOT VERIFIED (native rows wait for the device pass).

### Findings

| # | Issue | WCAG | Severity | Fix |
| --- | --- | --- | --- | --- |
| 1 | The material rail and the material rows are `role="radio"` buttons that are each a tab stop. A radio group should be one tab stop with arrow keys moving the choice. | 2.1.1, 4.1.2 | Major | A shared `RadioGroup` in `@acme/ui` with roving `tabIndex` and arrow, Home and End keys; on native, the platform segmented or list selection control (law 7). Owner: the storefront build (M5), before these screens leave labs. |
| 2 | The bag link's accessible name reads "bag(0)": the `aria-label` sits on the inner view, not the anchor. | 2.4.4, 4.1.2 | Minor | Put "Your bag, 0 pieces" on the link element. |

### Colour contrast

Every text pair the direction draws is measured in `packages/theme/directions.test.ts` (4.5:1 minimum). For Index:

| Element | Foreground | Background | Ratio | Required | Pass |
| --- | --- | --- | --- | --- | --- |
| Body and headings | ink `#1B1E1A` | ground `#F3F2EE` | 15.03 | 4.5 | PASS |
| Collection, captions, delivery | muted `#585E55` | ground `#F3F2EE` | 5.96 | 4.5 | PASS |
| Disabled checkout outline and label | muted `#585E55` | raised `#FFFFFF` | 6.67 | 4.5 / 3 | PASS |
| Add to bag label | on-accent `#F7F8F4` | accent `#4F6046` | 6.36 | 4.5 | PASS |
| Selected ring, "Show every piece" link | accent-ink `#4A5A42` | ground | 6.62 | 3 / 4.5 | PASS |

Round 1's disabled checkout (on-accent text over a 50% accent fill, about 2.2:1) was replaced by the outline in round 2.

### Keyboard navigation (desktop 1440)

| Page | Tab order | Notes |
| --- | --- | --- |
| Home | Wordmark, bag, ten material tiles, six product cards, then the page end | Every stop shows a focus outline; Enter or Space on a tile filters the grid |
| Product page | Wordmark, bag, five material rows, Add to bag | After Add to bag, "View bag" joins the order |
| Bag | Wordmark, bag, per line: product link, One fewer, One more, Remove; then the disabled checkout is skipped | Each control's name includes the product title ("Remove: Arc Modular Sofa") |

### Screen reader (names checked in the DOM, not with an assistive technology)

| Element | Announced as |
| --- | --- |
| Material tile | "Sage wool, radio button, not checked" |
| Grid heading after filtering | "Pieces in sage wool" (live region) |
| Quantity group | "Quantity, Arc Modular Sofa" with "One fewer: Arc Modular Sofa" and "One more: …" |
| Re-pricing | `aria-busy` on main, "Updating prices" in a live region |
| Swatch photos beside their names | Empty `alt`, so the name is read once |

### Not checked here

200% text zoom and reduced motion (the motion lane adds the signature moments), and VoiceOver and TalkBack on devices.

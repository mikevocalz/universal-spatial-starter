## Accessibility audit: Index storefront (home, product page, bag)

**Standard:** WCAG 2.2 AA | **Date:** 2026-11-29 | **Build:** production, `ATELIER_LABS=1`, Chromium 1255 via Playwright

### Summary

**Issues found:** 2 | **Critical:** 0 | **Major:** 1 | **Minor:** 1 | **Open:** 0 (both fixed in the W1 jury-gate pass, see "Fixes"). Lighthouse accessibility: 100 on all six home and product runs (`docs/evidence/W1/lighthouse/`). Automated checks catch a fraction of issues; screen-reader passes on VoiceOver and TalkBack are NOT VERIFIED (native rows wait for the device pass).

### Findings

| # | Issue | WCAG | Severity | Fix |
| --- | --- | --- | --- | --- |
| 1 | The material rail and the material rows are `role="radio"` buttons that are each a tab stop. A radio group should be one tab stop with arrow keys moving the choice. | 2.1.1, 4.1.2 | Major | **Fixed.** Roving `tabIndex` from `rovingTabIndex` and arrow, Home and End keys from `nextRadioIndex` (`@acme/ui/radio-group`), wired by `radioKeyDown` in `packages/app/storefront/parts.tsx`. Native keeps the platform's own focus model (law 7). |
| 2 | The bag link's accessible name reads "bag(0)": the `aria-label` sits on the inner view, not the anchor. | 2.4.4, 4.1.2 | Minor | **Fixed.** `BagLink` puts "Your bag, 0 pieces" on the `<a>` itself; the visible text is "Bag (0)". |

### Fixes (W1 jury-gate pass)

Verified by `node tooling/verify-storefront-keyboard.mjs` (Playwright Chromium against the production build with `ATELIER_LABS=1`): 29 checks, all PASS, exit 0.

- Home rail: one Tab stop (the first tile before a choice, the checked tile after); ArrowRight, ArrowLeft, ArrowDown, Home and End move the choice and the focus together and wrap at the ends; each choice writes `?material=` to the URL; one Tab leaves the rail; Shift+Tab comes back to the checked tile; Space on the checked tile clears the filter.
- Product rows: `?material=charcoal-felt` preselects that row; one Tab stop on the checked row; arrows and Home move choice, focus, the caption and the URL; one Tab leaves for Add to bag; Enter adds the piece.
- Bag link: "Your bag, 0 pieces" on the anchor, then "Your bag, 1 piece" after adding.
- The radios' accessible names are the material names alone ("Sage wool, radio button, checked"); the visible "Selected" no longer joins the name.
- Forced colours: Add to bag and the other filled actions get a `ButtonText` border, and every home rail tile a `ButtonText` edge, since forced colours drop their fill (`matrix.mjs` windows-hc: PASS on all three screens). The chosen tile and row take the system `Highlight` border and the others `Canvas`, with the bold, underlined name (home) or "Selected" (product) as a non-colour cue. Captures: `docs/evidence/W1/directions/index-{home,product}-forced-colors-{desktop-1440,web-320}.png` (Chromium `forcedColors: 'active'`, not Windows itself).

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
| Home | Wordmark, bag, the material rail (one stop), "Show every piece" when filtered, the product cards, then the page end | Every stop shows a focus outline; Enter or Space on a tile filters the grid |
| Product page | Wordmark, bag, the material rows (one stop), Add to bag | After Add to bag, "View bag" joins the order |
| Bag | Wordmark, bag, per line: product link, One fewer, One more, Remove; then the disabled checkout is skipped | Each control's name includes the product title ("Remove: Arc Modular Sofa") |

### Screen reader (names checked in the DOM, not with an assistive technology)

| Element | Announced as |
| --- | --- |
| Material tile | "Sage wool, radio button, not checked" (group: "Start with the material") |
| Bag link | "Your bag, 3 pieces, link" |
| Offline and pricing errors | `role="status"` notices, read when they appear |
| Grid heading after filtering | "Pieces in sage wool" (live region) |
| Quantity group | "Quantity, Arc Modular Sofa" with "One fewer: Arc Modular Sofa" and "One more: …" |
| Re-pricing | `aria-busy` on main, "Updating prices" in a live region |
| Swatch photos beside their names | Empty `alt`, so the name is read once |

### Not checked here

200% text zoom and reduced motion (the motion lane adds the signature moments), and VoiceOver and TalkBack on devices.

# Device matrix: storefront group

Every storefront screen is checked at each row below, in light and dark. Viewports are window size classes from `packages/theme/tokens.ts:widthClassMinDp`, not device names. The navigation rows follow PR #19's rail policy (decisions, "keep PR #19"): every foldable shows the right rail, folded or open.

| Row | Viewport (CSS px / pt) | Width class | Navigation | Storefront layout | W1 status |
| --- | --- | --- | --- | --- | --- |
| Web 320 | 320 × 640 | compact | Bottom bar (web) | One column; material rail scrolls with a peek; product page order: packshot, identity, price, materials, add, specs, room | Captured, light and dark: `docs/evidence/W1/directions/index-*-web-320{,-dark}.png`, every state, and first viewport `index-{home,product}-first-320x640{,-dark}.png` |
| Compact phone | 390 × 844 | compact | Native bottom tabs | As web 320 | Web first viewport only: `index-{home,product}-first-390x844{,-dark}.png`; native NOT VERIFIED (devices last) |
| Foldable, folded | 360 × 800 class | compact | Right rail (PR #19) | As compact, inside the rail | Web layout captured, light and dark: `index-{home,product,bag}-foldable-folded-360{,-dark}.png`; native rail NOT VERIFIED |
| Foldable, open | 720 × 800 class | medium | Right rail | Grid two across; product page still one column | Web layout captured, light and dark: `index-{home,product,bag}-foldable-open-720{,-dark}.png`; native rail NOT VERIFIED |
| Tablet | 820 × 1180 | medium | Right rail | Grid two across; rail tiles scroll | Web layout captured, light and dark: `index-{home,product,bag}-tablet-820{,-dark}.png`; native rail NOT VERIFIED |
| Desktop 1440 | 1440 × 900 | large | Right rail (web) | Grid three across; all ten rail tiles visible; product page two columns with a sticky buy box | Captured, light and dark: `docs/evidence/W1/directions/index-*-desktop-1440{,-dark}.png` |

The foldable and tablet sizes stand in for their width classes; the device pass replaces them with the measured window sizes.

## How to capture

- Web rows: serve a production build with `ATELIER_LABS=1`, then `node tooling/shoot-directions.mjs`. It adds three pieces through the product pages' own buttons before shooting the bag, so the bag is a real session state, and reaches every state through a real code path (offline through `context.setOffline`, loading and error by holding or aborting the request, not-found through an unknown slug). Full-page captures grow the viewport to the page height, so the compact sticky bars rest at the page end.
- Native rows: the final device pass (owner's rule: devices last). Simulator captures are reported as simulator evidence, never as device evidence (law 13).

## Cross-platform matrix

`matrix.mjs` on home, product page and bag (Windows 125% and 150%, High Contrast, Linux, Android, reflow 320, reduced motion, l10n): no FAIL; one warn on home at 1280 × 610. Firefox and WebKit not installed, NOT VERIFIED. Summary: `docs/evidence/W1/MATRIX.md`. Computed type: `docs/evidence/W1/TYPE-REPORT.md` (two faces, Archivo and Archivo Expanded; smallest text 14 px).

## Dark theme

`semantic` in `tokens.ts` is Index in light and dark, and the app follows the system (decision 12). `tooling/shoot-directions.mjs` shoots both schemes; dark captures end in `-dark.png`.

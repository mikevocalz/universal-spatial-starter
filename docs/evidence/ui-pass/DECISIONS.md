# UI pass decisions

One row per open choice a lane hit, decided with the `product-decisions` skill. Append; do not rewrite earlier rows.

| Date | Lane | Question | Disposition / choice | Evidence | Revisit when |
|---|---|---|---|---|---|
| 2026-12-02 | ui-mobbin | One sheet per screen group, or separate web and iOS sheets? | One sheet per group under `docs/design/mobbin/`, web and iOS rows together with a Platform column, matching the existing sheets | Existing sheets already carry a Platform column (`consent.md` mixes Web and iOS) | A lane needs a platform-only sheet for its 00-mobbin.md |
| 2026-12-02 | ui-mobbin | Re-pull iOS for home, product, bag and membership? | DEFER: not re-pulled; their existing sheets are already iOS (2026-11-28 and later) and every link resolves | `storefront-home.md`, `product-page.md`, `bag.md`, `membership.md` headers; re-check lines appended 2026-12-02 | The W4 mobile lane's critique (step 06) finds a gap |
| 2026-12-02 | ui-mobbin | Showroom is not on the spec's "still to pull" list for web; pull it? | BUILD for iOS only (`showroom.md`), as the spec asks for every storefront screen on iOS; web showroom left to the W3 shop lane | Spec line 145 | W3 ui-web-shop starts `/showroom` |
| 2026-12-02 | ui-mobbin | Mobbin returned cancellation flows, not return flows, on web | Log them as returns references for step order only, with a coverage note | `returns.md` coverage note; web log `search_flows` "returning an online order" | Mobbin adds a web returns flow |
| 2026-12-02 | ui-mobbin | No 3D configurator or room planner exists on Mobbin web | Log the nearest structural analogues (2D customisers, canvas editors, a floor-plan viewer) with a coverage note; no invented references | `configurator.md`, `room-planner.md` coverage notes | A real web configurator appears on Mobbin |
| 2026-12-02 | ui-mobbin | `VisualSelect` and a radio group are not exported from `@acme/ui` | Name only exported parts in "Carried by" (`Fieldset` + `Card` + `Image`, `Select`, `List`); note the gap | `packages/ui/index.ts`, `packages/ui/package.json` exports | The kit lane exports a rich option picker or radio group |

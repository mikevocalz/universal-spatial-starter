## Mobbin pass: dashboard overview and orders

Surface: `apps/admin-vite` overview and orders, plus the custom widgets in `packages/payload/src/admin` (`OverviewWidget`, `OverviewTables`, `HealthWidget`, `HealthTable`, `MedusaCommercePanel`).

Source: pulled 2026-12-02 on web and written into `ATELIER_UI_CONSISTENCY_PROMPT.md` ("MOBBIN REFERENCES ALREADY PULLED"). Links copied exactly as the spec gives them; judged by the spec author from previews, not re-run in this lane. Probed on 2026-12-02 in this lane: each returns HTTP 200. Structure only.

Filter: the dashboard looks like the site (decision 6): pale ground, white cards, one primary action per view, tables no denser than Shopify's.

"Carried by" names the existing part that would hold the move. Dashboard views import from `@acme/ui/admin` (the console barrel) and `@acme/ui/html`. `StatCard` exists in `packages/ui/charts` but `charts` is not in the package export map, so stat tiles are written as `Card` + `Heading` + `Text` unless the kit lane exports it.

### Adopted
| App | Platform | Link | What the screen shows | Note | Carried by |
|---|---|---|---|---|---|
| Squarespace | Web | https://mobbin.com/screens/73a6fc00-421e-4c71-8d6a-e1f43b2f78ed | Products and Services | TAKE: white cards on a pale ground, three stat tiles, recent-orders table, one dark Create button. Closest to ATELIER's tone. | `Card` x3, `DataTable`, `Button` (solid), all from `@acme/ui/admin` |
| Shopify | Web | https://mobbin.com/screens/0dffc098-7a8e-43f6-b8dc-0ea449dc5d64 | Orders | TAKE: metric strip above the table, status chips, row density as the upper limit. Chips stay at control radius (decision 2). | `Card` strip, `DataTable`, `Badge` |
| Wix | Web | https://mobbin.com/screens/af25cb87-2618-415f-8a9b-d7f6046807db | Products | TAKE: thumbnail rows with variant count, one primary action top right. | `DataTable` with `Image` cells, `Toolbar` + `Button` |
| Etsy | Web | https://mobbin.com/screens/34d10445-769b-4e49-8c4c-4096426c5f78 | Listings | TAKE: grid and list toggle with a filter column on the right. | `SegmentedControl` (grid, list), `FilterBar` in an `Aside` from `@acme/ui/html` |

### Refused
| App | Platform | Link | What the screen shows | Note |
|---|---|---|---|---|
| Wix | Web | https://mobbin.com/screens/af25cb87-2618-415f-8a9b-d7f6046807db | Products | REJECT: its saturated blue and upgrade prompts. The row structure is adopted above. |
| Salesforce | Web | https://mobbin.com/screens/5ac4d8a6-47be-47c8-8a22-cad0f8f8f5ca | Business Overview | REJECT: three layers of chrome before any content. |

### Patterns refused
- Stacked navigation and header chrome above the first number (Salesforce).
- Upgrade prompts inside the console (Wix).

### Queries used
- Spec rows only; not re-run. The W5 dashboard lane re-checks them in step 06 (critique) per the spec.

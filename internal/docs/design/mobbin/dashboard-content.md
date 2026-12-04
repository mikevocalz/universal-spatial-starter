## Mobbin pass: dashboard collections and content

Surface: `apps/admin-vite` collection list and document edit, plus `SemanticCollectionList`, `SemanticTextField`, `SemanticTextareaField`, `SemanticSelectField` and `OptionValueSelect` in `packages/payload/src/admin`, and `packages/ui/admin` (content controls).

Source: pulled 2026-12-02 on web and written into `ATELIER_UI_CONSISTENCY_PROMPT.md` ("MOBBIN REFERENCES ALREADY PULLED"). Links copied exactly as the spec gives them; judged by the spec author from previews, not re-run in this lane. Probed on 2026-12-02 in this lane: each returns HTTP 200. Structure only.

Filter: a quiet list with one New action; editing happens beside the list; one Save per view.

"Carried by" names the existing part that would hold the move: `@acme/ui/admin` (console barrel), `@acme/ui/admin/content` (content controls) and `@acme/ui/html`.

### Adopted
| App | Platform | Link | What the screen shows | Note | Carried by |
|---|---|---|---|---|---|
| Webflow | Web | https://mobbin.com/screens/038012ae-99eb-439f-a7b5-c4b7bfef8cf4 | CMS collection | TAKE: plain list with a status column and one New item button. | `DataTable` with `Badge` status cells, `Button` (solid) |
| Framer | Web | https://mobbin.com/screens/a667c8b1-ed43-40d1-9bb6-68c7eb6853b6 | CMS | TAKE: field editing in a small rounded side panel. | `BottomSheet` (side sheet), `FormField` + `TextField` / `Select` |
| Amplitude | Web | https://mobbin.com/screens/dd8b715c-91cc-44e1-af9c-6ca147f45b9b | All Content | TAKE: search, two filters and a list and grid switch above a quiet table. | `SearchBar`, `FilterBar`, `SegmentedControl`, `DataTable` |
| Shopify | Web | https://mobbin.com/screens/21419568-e116-4f44-a00d-e2f9774ae376 | Bulk edit collections | TAKE: inline cell editing with an unsaved-changes badge and one Save. | `DataTable` with `TextField` cells, `Badge`, `Button` |

### Refused
None recorded in the spec for this group. The refusals in `dashboard-overview.md` (stacked chrome, upgrade prompts) apply here too.

### Queries used
- Spec rows only; not re-run. The W5 dashboard lane re-checks them in step 06 (critique) per the spec.

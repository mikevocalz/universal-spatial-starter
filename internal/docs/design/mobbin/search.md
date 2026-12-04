## Mobbin pass: shop and search (results, filters, no results)

Routes: web `/shop`, `/search`; mobile `shop`, `search`.

Sources:
- "From the spec" rows: pulled 2026-12-02 on web and written into `ATELIER_UI_CONSISTENCY_PROMPT.md` ("MOBBIN REFERENCES ALREADY PULLED"). Links copied exactly as the spec gives them; judged by the spec author from previews. Probed on 2026-12-02 in this lane: each returns HTTP 200.
- New rows: Mobbin MCP `search_screens`, 2026-12-02, mode `standard`. URLs exactly as the tool returned them. Web calls in the lane session, iOS calls by a research subagent with the raw output logged.

Structure only: no visuals, palette, type or copy are taken. Filter: the product photograph is the main signal; filters and sort stay quiet; a dead end always offers a way out.

"Carried by" names the existing `@acme/ui` component or `@acme/ui/html` element that would hold the move.

### Adopted
| App | Platform | Link | What the screen shows | Note | Carried by |
|---|---|---|---|---|---|
| Urban Outfitters | Web | https://mobbin.com/screens/882ae959-eade-4c9d-8bb6-30722390f2dd | From the spec: category page, image-first three-column grid, filter row above it, sort on the right | TAKE: grid with the filter row above and sort at the row's end. | `FilterBar` above a grid of `Card` + `Image`; `Select` for sort; `Section` from `@acme/ui/html` |
| Programa | Web | https://mobbin.com/screens/d5a45ee9-2252-470d-b41c-bd7525dcbf59 | From the spec: thumbnail rows with material and dimension columns | TAKE: list view for Studio and Spaces piece lists. | `DataTable` with `Image` thumbnails, or `Table`/`TableRow` from `@acme/ui/html` |
| Quartz | Web | https://mobbin.com/screens/8e729926-734d-441b-a1da-daeb630e2952?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | No results: the search field stays at the top with the query in it, then a heading and one line of advice | TAKE: keep the field and the query on the empty state so the fix is editing what is already there. Heading plus one line, no illustration. | `Search` from `@acme/ui/html` wrapping `SearchBar`; `EmptyState` (title and one line) |
| Base44 | Web | https://mobbin.com/screens/462fd828-dc42-4dd6-aedf-7a53f630e747?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Search field, sort and filter selects, category chips, then "No apps found / Try adjusting your search or filters" in the results area | TAKE: filters and chips stay rendered above the empty message, and the message names filters as a cause. | `FilterBar` stays mounted; `EmptyState` in the grid slot |
| Jitter | Web | https://mobbin.com/screens/abd1aac4-9417-4526-8960-81188a0377c1?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Results for 'x'" heading, category list on the left, empty message with a "browse all" link inline | TAKE: the empty message carries one link back to the full catalogue. | `EmptyState` with one `LinkButton` |
| Klarna | iOS | https://mobbin.com/screens/a58cc841-7541-4878-aab8-99c7cf9a32da?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Search field with back, a filter button with a count, applied filters as removable chips, two-column grid with a save heart on each image | TAKE: filter entry first, applied filters as one row of removable chips, save on the image. | `SearchBar`, `FilterBar`, `IconButton` (save) over `Image` |
| IKEA | iOS | https://mobbin.com/screens/1deb82d7-5b54-4110-acc1-0856bb7d68d2?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | No results: "Try these common search terms" chips, then an inspiration photo grid | TAKE: suggested queries first, then editorial images, so the dead end still leads somewhere. | `EmptyState`, then `Button` (ghost) chips, then `EditorialCard` grid |
| OpenTable | iOS | https://mobbin.com/screens/3f19a983-fff1-4867-9bd3-ab0d8cc77d1f?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Query and filter chips stay at the top; centred empty message with one line of advice | TAKE: same as Quartz on phone: field and filters in place, message below. | `SearchBar`, `FilterBar`, `EmptyState` |
| Airbnb | iOS | https://mobbin.com/screens/ecf07b80-e9a8-4a62-b392-6274ec376bf9?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | No-results line that repeats the query, a rule, one line on why results may be missing | TAKE: plain inline message under the sort control. | `Text` + `Paragraph` inside the results `Section` |

### Refused
| App | Platform | Link | What the screen shows | Note |
|---|---|---|---|---|
| Walmart | Web | https://mobbin.com/screens/3324dd35-0605-444c-83e9-165b163052ed | From the spec: search results | REJECT: badges, chips and a filter rail competing with the product. |
| Amazon | Web | https://mobbin.com/screens/a4935a0f-869e-4fca-8b92-05c1d964e898 | From the spec: search results | REJECT: sponsored rows and star ratings as the main signal. |
| Slite | Web | https://mobbin.com/screens/e9c4dea2-420e-4b4d-b2f3-f4b8344668bb?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Large spot illustration with "No results found" and nothing else | REJECT: an illustration with no next step. ATELIER's empty states use the motif family (spec, Algorithmic Art) and always one way out. |
| Dollar Shave Club | Web | https://mobbin.com/screens/df9d4078-2da6-463d-b973-4bcf575b4946?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | No-results panel that fills with Best sellers and a "View all (0)" button | REJECT: a best-seller push in place of help, and a button that leads to zero results. |
| DoorDash | iOS | https://mobbin.com/screens/4064a196-a5d6-4ffb-8a0c-525dfa365cef?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Deals" as the first chip, sponsored products at the top of results | REJECT: sponsored rows and a deals filter first. |
| Yami | iOS | https://mobbin.com/screens/f4e2f062-b57b-44f0-8aae-034577a98789?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Hot, BestSeller and LowPrice chips, percentage badges, struck prices, sold counts | REJECT: badge wall and discount-led filtering. |
| talabat | iOS | https://mobbin.com/screens/b2632831-b309-4156-bb83-8ec9e600be05?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | No-results copy names spelling and filters as causes; a "Limited time" banner on the same screen | Mixed: the message layout matches Quartz and OpenTable; the banner is refused. |

Also returned and not logged: Fresha (an admin empty state, not search).

### Patterns refused
- Sponsored or promoted rows inside results (Amazon, DoorDash).
- Discount badges, sold counts and deal chips as filters (Walmart, Yami).
- Empty states with no next step, or with a sales push in place of help (Slite, Dollar Shave Club).

### Queries used
- `online store search results page with no results empty state` (web, limit 6).
- `shopping app search results screen` (ios, limit 6).
- `shopping app search no results empty state` (ios, limit 6).

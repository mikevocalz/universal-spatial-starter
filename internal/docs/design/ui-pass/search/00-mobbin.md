# Search: Mobbin references

Routes: web `/search`, mobile `search`. `SearchScreen` renders the same `CatalogSection` as Shop with `title={catalogCopy.searchTitle}`; this sheet covers the query and the no-results path. Grid references are in `../shop/00-mobbin.md`.

Source sheet: `docs/design/mobbin/search.md`. Links are copied from it as written. Structure only.

## Adopted

| App | Platform | Link | Pattern | What W3 built from it |
|---|---|---|---|---|
| Quartz | Web | https://mobbin.com/screens/8e729926-734d-441b-a1da-daeb630e2952?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | The field keeps the query on the empty state; heading plus one line of advice | `SearchBar` keeps `draft` while `EmptyState` shows `noMatchHeading` and `noMatchBody` below it |
| OpenTable | iOS | https://mobbin.com/screens/3f19a983-fff1-4867-9bd3-ab0d8cc77d1f?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Field and filter chips stay in place; message below | Chips and sort stay mounted above the empty state |
| Jitter | Web | https://mobbin.com/screens/abd1aac4-9417-4526-8960-81188a0377c1?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | The empty message carries one way back to the full catalogue | `Button variant="outline"` "Clear search and filters" resets query and category |
| Base44 | Web | https://mobbin.com/screens/462fd828-dc42-4dd6-aedf-7a53f630e747?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | The message names filters as a cause | `noMatchBody` names the category |
| IKEA | iOS | https://mobbin.com/screens/1deb82d7-5b54-4110-acc1-0856bb7d68d2?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Suggested queries, then editorial photos, on no results | Not built: no suggested terms or photos yet |
| Airbnb | iOS | https://mobbin.com/screens/ecf07b80-e9a8-4a62-b392-6274ec376bf9?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | No-results line that repeats the query | Not built: the heading says "that search" without quoting the query |

## Refused

| App | Platform | Link | Pattern refused |
|---|---|---|---|
| Slite | Web | https://mobbin.com/screens/e9c4dea2-420e-4b4d-b2f3-f4b8344668bb?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Large illustration and no next step. ATELIER's empty state uses the Plainsawn `empty` motif and always one action |
| Dollar Shave Club | Web | https://mobbin.com/screens/df9d4078-2da6-463d-b973-4bcf575b4946?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | A best-seller push and a "View all (0)" button in place of help |
| talabat | iOS | https://mobbin.com/screens/b2632831-b309-4156-bb83-8ec9e600be05?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Message layout kept; the "Limited time" banner refused |
| Amazon (spec) | Web | https://mobbin.com/screens/a4935a0f-869e-4fca-8b92-05c1d964e898 | Sponsored rows and star ratings in results |

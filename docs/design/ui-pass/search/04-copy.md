# Search: copy

Skill: `design:ux-copy` (loaded), then `no-ai-slop`. Voice rules: short, concrete, material-first, sentence case, no exclamation marks, no "elevate", "seamless" or "curated".

## Where the words live

Copy deck `packages/app/copy/catalog.ts` (`catalogCopy`, shared with Shop). Document title: `packages/app/copy/search.ts` `searchCopy.title`. The clear-field label lives in the kit (`packages/ui/SearchBar.tsx`). No Payload strings on this screen.

## Strings on the search path

| Element | Source | Key | Text |
|---|---|---|---|
| H1 | deck | `catalogCopy.searchTitle` | Find furniture |
| Document title | deck | `searchCopy.title` | Search |
| Field label and placeholder | deck | `catalogCopy.searchLabel` | Search furniture |
| Submit | deck | `catalogCopy.searchAction` | Search |
| Clear the field | kit | `SearchBar` `aria-label` literal | Clear search |
| Loading | deck | `catalogCopy.loading` | Loading furniture |
| No results heading | deck | `catalogCopy.noMatchHeading` | Nothing matches that search |
| No results body | deck | `catalogCopy.noMatchBody` | Try another word, or clear the category to see the whole catalog. |
| Way out | deck | `catalogCopy.clearFilters` | Clear search and filters |
| Error | deck | `catalogCopy.failed` / `retry` | The furniture did not load. Check your connection and try again. / Try again |

Filter, sort, grid and card strings are the same keys as Shop (`../shop/04-copy.md`).

## Changed in W3 (before, after)

| Before | After |
|---|---|
| `title="Find furniture"` literal in `SearchScreen.tsx` | `catalogCopy.searchTitle` (same words) |
| No furniture matches. Try another search or category. | Nothing matches that search / Try another word, or clear the category to see the whole catalog. |
| Couldn’t load furniture. Please try again. | The furniture did not load. Check your connection and try again. |

## Voice check

Passes: sentence case, no exclamation marks, no banned words, the dead end names a fix and gives one action.

Findings:
- The heading does not repeat the query (Airbnb reference). "Nothing matches “walnut”" would tell the shopper what was searched; it needs a `noMatchHeading(query)` function key.
- `searchCopy.title` ("Search") and the H1 ("Find furniture") differ; the browser tab and the page heading name the same screen two ways.
- `searchCopy.emptyHeading` / `emptyBody` / `emptyAction` ("Nothing to search yet") are not rendered by `SearchScreen`.

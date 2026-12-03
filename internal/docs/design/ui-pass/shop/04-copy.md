# Shop: copy

Skill: `design:ux-copy` (loaded), then `no-ai-slop`. Voice rules: short, concrete, material-first, sentence case, no exclamation marks, no "elevate", "seamless" or "curated".

## Where the words live

All screen strings are in the copy deck `packages/app/copy/catalog.ts` (`catalogCopy`, new in W3; deck section "Shop and Search" in `docs/design/COPY.md`). Page title metadata: `packages/app/copy/shop-home.ts` `shopCopy.title`. Nothing on Shop comes from Payload pages; product names, photos and alt text come from Payload product content through Medusa, prices from Medusa.

## Strings on screen

| Element | Key | Text |
|---|---|---|
| H1 | `CatalogSection` default `title` (literal) | Shop |
| Document title | `shopCopy.title` | Shop |
| Search field label and placeholder | `catalogCopy.searchLabel` | Search furniture |
| Search button | `searchAction` | Search |
| Chip group label | `categoryLabel` | Filter by category |
| First chip | `allCategories` | All furniture |
| Sort label | `sortLabel` | Sort by |
| Sort options | `sortNewest` / `sortNameAsc` / `sortNameDesc` | Newest / Name A–Z / Name Z–A |
| Loading | `loading` | Loading furniture |
| Filtered, empty | `noMatchHeading` / `noMatchBody` / `clearFilters` | Nothing matches that search / Try another word, or clear the category to see the whole catalog. / Clear search and filters |
| Unfiltered, empty | `emptyHeading` / `emptyBody` / `emptyAction` | The catalog is empty for now / No furniture is on sale yet. The showroom has the pieces we are making. / Visit the showroom |
| Error | `failed` / `retry` | The furniture did not load. Check your connection and try again. / Try again |
| Paging | `more` | Show more furniture |
| Grid label | `listLabel` | Furniture |
| Card without photo | `noPhoto` | No photograph yet |
| Card price prefix | `fromPrefix` | From |

## Changed in W3 (before, after)

| Before | After |
|---|---|
| Loading furniture… | Loading furniture |
| No furniture matches. Try another search or category. | Nothing matches that search / Try another word, or clear the category to see the whole catalog. |
| No furniture is available yet. | The catalog is empty for now / No furniture is on sale yet. The showroom has the pieces we are making. |
| Couldn’t load furniture. Please try again. | The furniture did not load. Check your connection and try again. |
| No photo available | No photograph yet |

## Voice check

Passes: sentence case, no exclamation marks, no banned words, every empty state names a cause and offers one action.

Findings:
- `noMatchHeading` says "that search" when the shopper only picked a category and typed nothing.
- H1 "Shop" is a literal default prop, not `shopCopy.title` or a `catalogCopy` key.
- `shopCopy.emptyHeading` / `emptyBody` / `emptyAction` ("The catalog opens here") are not rendered by `ShopScreen`; Shop uses `catalogCopy.emptyHeading` instead, so two decks hold an empty-catalog message.

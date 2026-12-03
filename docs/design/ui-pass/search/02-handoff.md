# Search: handoff

Skill: `design:design-handoff` (loaded). Source: `packages/app/screens/roots/SearchScreen.tsx` (renders `CatalogSection title={catalogCopy.searchTitle}`), `CatalogSection.tsx`, `CatalogGrid.tsx`, `packages/app/copy/catalog.ts`. Layout, tokens and the grid are identical to Shop: see `../shop/02-handoff.md` for the full width table. Web only; fold postures do not apply on web, foldables are W4.

## Grid and widths (summary)

| Width | Search row | Results |
|---|---|---|
| 320 / 375 | `SearchBar flex-1` + outline Search button in one `flex-row gap-3` | 1 column |
| 768 | as above, inside `md:px-10` | 2 columns (from 576) |
| 1024 | filter row turns to `lg:flex-row`, sort at the right | 2 columns |
| 1440 | as 1024, content capped at `max-w-content-wide` | 3 columns (from 1280) |

## Tokens

As Shop: `bg`, `text`, `text-muted`, `border`, `border-strong`, `surface-raised`, `surface-sunken`, `accent` (selected chip), `focus`; `rounded-control`, `rounded-media`.

## Components specific to the search path

| Element | Kit component | Variant / props |
|---|---|---|
| Field | `SearchBar` | `value={draft}`, `onChangeText` writes `draft` to the instance store, `onSubmit={search}`; clear button inside the trailing edge |
| Submit | `Button` | `variant="outline"`, `title={catalogCopy.searchAction}` |
| No results | `LazyEmptyState` (kit `EmptyState`, lazy) | `motif="empty"`, `title={noMatchHeading}`, `description={noMatchBody}` |
| Way out | `Button` | `variant="outline"`, `title={clearFilters}`; sets `draft: ''` and `apply({ query: '', categoryId: '' })` |

`search()` trims the draft and calls `apply`, which resets the page to `INITIAL_PAGE` and requests offset 0.

## States

| State | Renders |
|---|---|
| Before a query | full catalog, newest first (same as Shop); H1 "Find furniture" |
| Loading | `P` `catalogCopy.loading`, polite live region |
| Results | `CatalogGrid` |
| No results (query or category set) | `EmptyState` + motif + "Clear search and filters" |
| Empty catalog (no query, no category) | `EmptyState` + motif + `LinkButton variant="outline"` to the showroom |
| Error / offline | `P` `catalogCopy.failed` + `Button variant="outline"` retry; the query stays in the field and in `request.filters` |
| Signed-out | Not applicable |

The query is held in the instance store only; it is not written to the URL, so a reload starts empty.

CTA for this view: none. The Search button is outline by decision; the results are the way forward.

Update while this lane ran: `CatalogSection.tsx` and `WishlistScreen.tsx` now import `LazyEmptyState as EmptyState` from `packages/app/content/lazy-empty-state.tsx` and pass `motif="empty"`. It lazy-loads the kit `EmptyState` and `@acme/assets/motif` together and renders `art={motifImage(motif)}`, so the result is the same component and art; while that chunk loads, `Suspense fallback={null}` renders nothing for a moment.

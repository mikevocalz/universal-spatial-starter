# Search: system

Skill: `design:design-system` (loaded). Search shares `CatalogSection` with Shop, so every system change in `../shop/03-system.md` applies. This file lists what is specific to the search path.

## Token diffs

None in `packages/theme/tokens.ts`.

## Kit additions

None used here.

## Variants used

`SearchBar` default face (not `variant="neon"`); `Button` outline for submit, clear and retry; `EmptyState` with `art`.

## Hardcoded values removed (before, after)

| File | Before | After |
|---|---|---|
| `SearchScreen.tsx` | `<CatalogSection title="Find furniture" />` | `<CatalogSection title={catalogCopy.searchTitle} />` |
| `CatalogSection.tsx` | `TextInput aria-label="Search furniture" keyboardType="web-search" maxLength={120} placeholder="Search furniture" returnKeyType="search" ... className="min-h-11 flex-1 border border-border bg-bg px-4 ..."` | `SearchBar aria-label={catalogCopy.searchLabel} placeholder={catalogCopy.searchLabel} ... className="flex-1"` |
| `CatalogSection.tsx` | Search `Pressable ... bg-cta` with `text-on-cta` label `'Search'` | `Button variant="outline" title={catalogCopy.searchAction}` |
| `CatalogSection.tsx` | no-match text `'No furniture matches. Try another search or category.'` in a muted `P` | `EmptyState` with `motifImage('empty')` and the clear action |
| `CatalogSection.tsx` | `onSubmitEditing={() => apply({ query: draft.trim() })}` repeated on the button | one `search` function used by both |

## Behaviour change to note

The old `TextInput` carried `maxLength={120}` and `keyboardType="web-search"`. `SearchBar` renders its `Input` with `role="searchbox"` and `returnKeyType="search"` but no length cap, so the 120-character limit is gone. The clear button's label "Clear search" is a literal inside `packages/ui/SearchBar.tsx` (kit, W2 scope). Keyboard type on device: NOT VERIFIED (W4).

## Hardcoded values still present

- The query is not mirrored to a `?q=` parameter (not a styling value, but a gap against the Quartz and Airbnb references).
- Card link focus classes in `CatalogGrid.tsx` (see Shop).

# Shop: system

Skill: `design:design-system` (loaded). Diff read from the W3 working tree.

## Token diffs

None in `packages/theme/tokens.ts`.

## Kit additions

None used here. `CHIP_FACE` and `SearchBar` are W2 kit pieces; this lane points the screen at them.

## Variants used

`SearchBar` default; `Button` outline (search, clear, retry, more); `LinkButton` outline; `EmptyState` with `art`; `Card` page surface `padded={false}`; `Photo` default rounded; `SemanticSelect skin="semantic"`.

## Hardcoded values removed (before, after)

| File | Before | After |
|---|---|---|
| `CatalogSection.tsx` | `const CONTROL = 'min-h-11 justify-center self-start border border-border px-4 focus-visible:outline-2 ...'` | removed; chips use `CHIP_FACE`, actions use `Button` |
| `CatalogSection.tsx` | `Choice` active state `bg-text` / `text-bg` (an inverted ink chip) | `CHIP_FACE.selected` (`border-accent bg-surface-sunken`), label `font-semibold` |
| `CatalogSection.tsx` | `TextInput ... className="min-h-11 flex-1 border border-border bg-bg px-4 ..."` | `SearchBar` (field face from `FIELD_FACE`, `rounded-control`) |
| `CatalogSection.tsx` | Search `Pressable` with `bg-cta` and `text-on-cta` | `Button variant="outline"` |
| `CatalogSection.tsx` | four `useState` calls | one `useInstanceStore<CatalogState>` |
| `CatalogSection.tsx` | "Try again" and "Show more furniture" drawn as `Choice` chips | `Button variant="outline"` |
| `CatalogSection.tsx` | empty and no-match as one muted `P` | `LazyEmptyState motif="empty"` (kit `EmptyState` with `motifImage('empty')`) and one way out |
| `CatalogSection.tsx` | `accessibilityLabel="Filter by category"` on a plain `View` | `role="group" aria-label={catalogCopy.categoryLabel}` |
| `CatalogGrid.tsx` | no-photo `View ... bg-surface-sunken` (square) | `Card padded={false}` (rounded, raised) |
| `CatalogGrid.tsx` | inline `'No photo available'`, `'From'`, `aria-label="Furniture"` | `catalogCopy.noPhoto`, `fromPrefix`, `listLabel`; price adds `lining-nums` |

## Hardcoded values still present

- `CatalogGrid.tsx` card `Link`: `focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-focus` instead of `FOCUS_RING`. The offset ring around a whole card is deliberate; the class string is not shared with the kit.
- `CatalogSection` default prop `title = 'Shop'` is a literal; `shopCopy.title` holds the same word.
- `min-[36rem]` breakpoint and native `md:w-[47%] xl:w-[30%]` are arbitrary values outside `breakpoints`.

# Shop: handoff

Skill: `design:design-handoff` (loaded). Source: `packages/app/screens/roots/ShopScreen.tsx`, `packages/app/screens/commerce/CatalogSection.tsx`, `CatalogGrid.tsx`, `packages/app/copy/catalog.ts`. Web only in this lane; fold postures do not apply on web, foldables are W4.

## Grid and widths

`Section` `max-w-content-wide` (72rem) centred, `px-4 md:px-10`, `pt-8 pb-16`, `gap-5`.

| Width | Header row | Filter row | Grid (web) |
|---|---|---|---|
| 320 | H1 `text-4xl`; `SearchBar flex-1` + outline Search button in one row | chips wrap; sort select below, `max-w-44` | 1 column, `gap-y-10` |
| 375 | as 320 | as 320 | 1 column |
| 768 | H1 `md:text-5xl` | as 320 | 2 columns (`min-[36rem]`, 576px up), `gap-x-6` |
| 1024 | as 768 | `lg:flex-row lg:items-end lg:justify-between`: chips `lg:flex-1`, sort `lg:shrink-0` at the right | 2 columns |
| 1440 | as 768 | as 1024 | 3 columns (`xl`, 1280 up) |

Native (W4): `gap-8 md:flex-row md:flex-wrap`, cards `md:w-[47%] xl:w-[30%]`.

## Tokens

`bg`, `text`, `text-muted`, `border` (filter row rule `border-b`), `border-strong` (outline buttons, field edge), `surface-raised` (field face, chip rest, no-photo card), `surface-sunken` (photo well, chip selected, hover), `accent` (selected chip edge), `focus`; radius `rounded-control` (field, buttons, chips), `rounded-media` (Photo, Card).

## Components

| Element | Kit component | Variant / props |
|---|---|---|
| Title | `H1` (web) / `Text accessibilityRole="header"` (native) | `id="catalog-title"` |
| Search field | `SearchBar` | default face, `aria-label` and `placeholder` = `catalogCopy.searchLabel`, `onSubmit` |
| Search action | `Button` | `variant="outline"` |
| Category chips | `Pressable` in `role="group"` | `CHIP_FACE.base` + `.rest` / `.selected`, `aria-pressed` |
| Sort | `SemanticSelect` | `skin="semantic"`, `label={catalogCopy.sortLabel}` |
| Card | `Link` > `Photo` in `StorefrontMediaMotion mode="card"` | `aspect-[4/5]`, default rounded |
| Card without photo | `Card` | `padded={false}`, `min-h-24 md:aspect-[4/5]` |
| More | `Button` | `variant="outline"`, `self-start` |

## States

| State | Renders |
|---|---|
| Loading (first page and "more") | `P` `catalogCopy.loading`, `accessibilityLiveRegion="polite"`; loaded cards stay |
| Error / offline | `P` `catalogCopy.failed` + `Button variant="outline"` `catalogCopy.retry` (re-requests the same offset) |
| Empty, no filter | `EmptyState motif="empty"` (lazy, see note) `emptyHeading` / `emptyBody`, `LinkButton variant="outline"` to `entryPath('showroom')` |
| Empty, filtered | `EmptyState motif="empty"` `noMatchHeading` / `noMatchBody`, `Button variant="outline"` `clearFilters` (clears draft, query, category) |
| Populated | `CatalogGrid` (lazy chunk, `Suspense fallback={null}`) |
| More available | `Button variant="outline"` `catalogCopy.more` |
| Categories failed | chip row hidden; the list still loads |
| Signed-out | Not applicable |

State lives in one `useInstanceStore<CatalogState>` (`draft`, `request`, `page`, `categories`).

CTA for this view: none. Shop is a browse view: each card is the way forward, and the Search button is outline by decision. Every action here (search, clear, retry, more, showroom) is outline.

Update while this lane ran: `CatalogSection.tsx` and `WishlistScreen.tsx` now import `LazyEmptyState as EmptyState` from `packages/app/content/lazy-empty-state.tsx` and pass `motif="empty"`. It lazy-loads the kit `EmptyState` and `@acme/assets/motif` together and renders `art={motifImage(motif)}`, so the result is the same component and art; while that chunk loads, `Suspense fallback={null}` renders nothing for a moment.

## Round 3: signature and first screen

- Signature: every card names its materials as photographs. Under the price, up to six 20px swatch photos (`SWATCH_CHIP.dot`, the small step radius) for the cloths, leathers and woods its variants are sold in (`MATERIALS` matched against the variant option values), with "+N" past six and an accessible name "Comes in <list>". Material is read before the category.
- First screen at 390: the category chips sit on one horizontally scrolling row (`flex-nowrap overflow-x-auto`, wrapping again from `md`), so the first packshot reaches the first screen.
- Motion storyboard (Kinetrell lane): none added; a static signature. The card's existing `StorefrontMediaMotion mode="card"` stays.
- Bundle: the grid (and the dots) is a lazy chunk, so the signature costs no first-load bytes.

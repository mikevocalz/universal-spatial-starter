# Home: handoff

Skill: `design:design-handoff` (loaded). Source: `packages/app/screens/roots/HomeScreen.tsx` (`MaterialIndex`, `HomeScreen`), `packages/app/content/PageSections.tsx`, `packages/app/content/states.tsx`. Web only in this lane; fold postures do not apply on web, foldables are W4.

## Grid and widths

| Width | Hero photo | Overlay card | Featured grid | B1 bento |
|---|---|---|---|---|
| 320 | full width, `aspect-[6/5] max-h-[34rem]` | `mx-4`, `px-4 pb-8 pt-6`, `-mt-16`; H1 `text-4xl` | 1 column, `gap-y-8` | stacked in `compactOrder` |
| 375 | as 320 | as 320 | 1 column | stacked |
| 768 (`md`) | `sm:aspect-[21/9]` (from 640) | `md:mx-10 md:px-9 md:pt-9`, `-mt-24`; words on `md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]`; H1 `md:text-5xl` | 2 columns (`sm:w-1/2`, from 640) | 12-column bands |
| 1024 (`lg`) | as 768 | as 768 | 2 columns | bands |
| 1440 | as 768 | H1 `xl:text-7xl` | 3 columns (`xl:w-1/3`, from 1280) | bands |

Content below the hero: `max-w-content-wide` (72rem) centred, `px-4 md:px-10`, `gap-16`, `pt-12`. Shell outer cap `max-w-[96rem]`.

## Tokens

`bg`, `surface-raised` (Card, ModuleCard), `surface-sunken` (photo wells), `text`, `text-muted`, `border` (rules, card edge), `accent` (selected swatch edge), `focus` (ring); radius `rounded-media` (Card, Photo), `rounded-surface` (ModuleCard), `rounded-control` (`SWATCH_CHIP`), `rounded-sm` (swatch photo: 8px chip minus 4px padding); widths `content-wide`, `content-narrow`, `content-measure`.

## Components

| Element | Kit component | Variant / props |
|---|---|---|
| Hero photo | `Photo` in `HomeEditorialMotion` | default `rounded`, `priority`, `sizes="100vw"` |
| Hero words | `Card` | `padded={false}`, page surface |
| Hero action | `LinkButton` | `variant={web ? 'solid' : 'outline'}`, size md |
| Material rail | `ScrollView horizontal` of `Pressable` | `SWATCH_CHIP.base` + `.rest`/`.selected`, `role="button"`, `aria-pressed`, `w-28` |
| B1 bento | `BentoGrid` via `SectionList`, in `HomeBentoMotion` | module photos `Photo rounded={false}` flush inside the `rounded-surface` ModuleCard |
| Featured cards | `Link` + `Photo` | `aspect-[4/5]`, default rounded |
| Clear filter | `Pressable` + `LINK_TEXT` | `min-h-11` |
| Service block divider | `Divider` | `art={motifImage('divider')}`, `spacing="none"`, above every `cta` section after the hero |
| Service block | `SectionList` `cta` | `LinkButton variant="outline"` |
| Shop / showroom exits | `LinkButton` | `variant="outline"` |

## States

| State | Renders |
|---|---|
| Loading | `PageSkeleton`: `LoadingSkeleton variant="custom"` hero band and bento bands, `variant="line"` heading |
| Error / offline | `LoadFailed`: H2, body, `Button` (solid) `contentCopy.retry`. No separate offline detection |
| Missing (no published page) | H1 `homeCopy.missingHeading`, P `homeCopy.missingBody`, then the outline exits |
| Populated | `MaterialIndex`; if the page has no `productRail` or hero, `PageSections` (its `HeroView` action is a solid `LinkButton`) |
| Partial (featured products failed) | P `homeCopy.featuredFailed` + `Button variant="outline"` `featuredRetry` |
| Material selected | H2 becomes `materialsShowing + name`, `materialsClear` appears; `HomeMaterialMotion` cross-fades |
| Signed-out | Not applicable: Home reads no session |

CTA for this view: the hero `LinkButton` (solid, web). The Payload `cta` block, "Shop furniture" and "Visit the showroom" are outline. On native the hero renders outline, so the native Home has no solid button (W4 to confirm).

## Round 3: the first screen and its signature

The white card over a full-bleed photo is gone (critic rounds 1 and 2: the category default). The first screen now has three planes:

| Plane | Element | Kit |
|---|---|---|
| Ground | Paper (`bg`) carrying the headline at `text-5xl` / `md:text-7xl` / `xl:text-8xl`, `leading-[0.95]`, left; body and the one solid `LinkButton` right, aligned to the headline's baseline at `lg` | `H1`, `P`, `LinkButton` |
| Subject | The room photograph, 16:9 from `sm` (4:5 on phones), inside the content width at the media radius | `Photo` in `HomeEditorialMotion` |
| Float | The material tray crossing the photograph's lower edge (`-mt-24`, inset 24px from the photo's sides): "Start with the material" and one 112px tile per cloth, leather and wood the featured pieces come in | `Card` on `surface-sunken`, `SWATCH_CHIP` tiles (1:1 swatch photos) |

The rail and the featured grid render because `seedContent` now refills an empty Home `productRail` (the W0 database had lost its relations when a block above it was removed).

Signature (storyboard for the Kinetrell lane; STORE-CONTRACT §6, Home row): a tile is chosen; its border draws in (120 ms, standard easing); cards leaving "Six pieces to start with" fade out (200 ms), the rest close the gap (300 ms, emphasized); the grid heading changes in place to "Pieces in <material>". Reduced motion: the filtered grid appears in one frame. `HomeMaterialMotion` already runs this recipe; no new motion code in this round.

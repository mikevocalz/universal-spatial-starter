# Showroom room: handoff

Skill: `design:design-handoff` (loaded). Source: `packages/app/showroom/ShowroomRoomScreen.tsx` (`Missing`, `RoomBody`, `PremiumEnter`, `PieceBlock`), `packages/app/copy/showroom.ts`, `packages/app/screens/account/parts.tsx` (`ActionButton`, `LiveStatus`), `packages/app/content/ModelStage.tsx`. Web only; fold postures do not apply on web, foldables are W4.

## Grid and widths

Body `max-w-content-wide self-center px-4 md:px-10 pt-8 pb-24 gap-14`.

| Width | Header | Hero | Tour stops | Pieces |
|---|---|---|---|---|
| 320 / 375 | H1 `text-4xl`, summary `max-w-content-measure` | `aspect-[3/2]` | stacked: photo then text | stacked: model or photo, then title and links |
| 768 | H1 `md:text-5xl` | `md:aspect-[21/9]` | `md:flex-row` / `md:flex-row-reverse` alternating, photo `md:basis-7/12` | stacked |
| 1024 | as 768 | as 768 | as 768 | `lg:flex-row lg:items-start`, media `lg:basis-7/12` |
| 1440 | as 768, capped 72rem | as 768 | as 768 | as 1024 |

## Tokens

`bg`, `text`, `text-muted`, `border` (piece rules), `border-strong` (text-only stop rule, outline links, accent-tone badge edge), `surface-sunken` (photo wells, `SceneFrame`), `danger` (open failure), `focus`; radius `rounded-media`, `rounded-surface` (`SceneFrame`), `rounded-control` (links, badge `sm` uses `rounded-sm`).

## Components

| Element | Kit component | Variant / props |
|---|---|---|
| Hero | `StorefrontMediaMotion mode="editorial"` > `Photo` | `priority`, default rounded |
| Studio+ marker | `Badge` | `tone="accent"` (the outline chip: accent is selection only), `size="sm"` |
| In 3D (headset only) | `ActionButton` | `look="primary"` (default): `bg-cta` |
| Studio+ locked | `PremiumGate` `locked` `Pressable` | `LINK_TEXT` label |
| Open status | `LiveStatus` | polite, atomic |
| Tour stop photo | `StorefrontMediaMotion mode="editorial"` > `Photo` | `aspect-[4/3]` |
| Piece media | `ModelStage` (in `SceneFrame`) or `Photo` | `aspect-[4/5]` |
| Piece links | `LinkButton` x2 | `variant="outline"`: "View the piece", "Choose materials" (model only) |
| Missing room | `Missing` | H2, body, `LinkButton` (solid) to the Showroom |
| Immersive | `ShowroomImmersive` | full-height, replaces the page |

## States

| State | Renders |
|---|---|
| Loading | `PageSkeleton` |
| Error / offline (read) | `LoadFailed` |
| Missing / closed | `Missing` |
| Populated | `RoomBody` |
| Premium room | `Badge` + `premiumNote` |
| Headset, free room | `ActionButton` "In 3D" |
| Headset, Studio+ room | `PremiumGate`: `checking` text, locked link, or the button |
| Opening | `ActionButton loading`, title `opening` |
| Open failed | `openFailed[failure]` in `text-danger` inside `LiveStatus` (signed-out, entitlement, not-found, offline, server) |
| In the room | `ShowroomImmersive` until `onExit` |
| Web | no "In 3D" section (`canEnterShowroom()` is `false`) |

CTA for this view: "In 3D" (`ActionButton`, `bg-cta`) on headset builds. On web: none; the piece links are outline. `Missing` carries its own single solid `LinkButton`.

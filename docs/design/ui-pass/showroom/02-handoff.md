# Showroom: handoff

Skill: `design:design-handoff` (loaded). Source: `packages/app/screens/roots/ShowroomScreen.tsx` (`ShowroomScreen`, `RoomCard`), `RootEmptyState.tsx`, `packages/app/copy/showroom.ts`. Web only; fold postures do not apply on web, foldables are W4.

## Grid and widths

`StorefrontPage` container `max-w-content-wide self-center px-4 md:px-10 pt-8 pb-24 gap-10`.

| Width | Title | Room list (2+ rooms) | One room (web) |
|---|---|---|---|
| 320 / 375 | H1 `text-4xl`, intro `max-w-content-measure text-lg` | 1 column, `gap-10`, photo `aspect-[3/2]` | stacked: photo, then words |
| 768 | H1 `md:text-5xl` | `md:flex-row md:flex-wrap`, cards `md:flex-1 md:basis-[40%] md:max-w-xl` (2 per row) | `md:flex-row md:items-center md:gap-8`, photo `md:w-[62%]` |
| 1024 | as 768 | 2 per row | as 768 |
| 1440 | as 768, capped at 72rem | 2 per row | as 768 |

## Tokens

`bg`, `text`, `text-muted`, `surface-sunken` (photo well, skeleton), `surface-raised` + `border` (no-photo `Card`), `focus`; radius `rounded-media` (Photo, Card, `LoadingSkeleton variant="custom"`).

## Components

| Element | Kit component | Variant / props |
|---|---|---|
| Title | `H1` (web only) | `showroomCopy.title` |
| Card | `View role="listitem"` > `Link` > `Section aria-labelledby` | whole card is one link; `aria-label={roomLink(title)}` |
| Card photo | `StorefrontMediaMotion` > `Photo` | `mode={featured ? 'editorial' : 'card'}`, `aspect-[3/2]`, default rounded |
| No photo | `Card` | `padded={false}`, `aspect-[3/2]` |
| Open tour | `Text` | `LINK_TEXT`, inside the card link |
| Skeleton | `LoadingSkeleton` | `variant="custom"`, two `aspect-[3/2]` blocks |
| Empty | `RootEmptyState` | H1, H2, body, `LinkButton` (solid) to `exit="shop"` |

## States

| State | Renders |
|---|---|
| Loading | two `LoadingSkeleton` blocks in a `View aria-busy` |
| Error / offline | `LoadFailed` (solid retry) inside `StorefrontPage` |
| Empty (no rooms) | `RootEmptyState id="showroom" copy={showroomCopy} exit="shop"`: no motif art |
| One room (web) | featured horizontal card |
| Two or more | wrapping list |
| Room without hero | `Card` placeholder |
| Signed-out | Not applicable on the list |

`analytics.capture('showroom_viewed')` fires on mount.

CTA for this view: none when rooms are listed; each card is the way in. The empty state's "Browse the shop" `LinkButton` is solid and is the only button on that view; `LoadFailed`'s retry likewise.

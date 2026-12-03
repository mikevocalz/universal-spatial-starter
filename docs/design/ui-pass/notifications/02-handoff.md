# Notifications: handoff spec

Skill: `design:design-handoff` (loaded). Screen: `NotificationsScreen` → `RootEmptyState` (`packages/app/screens/roots/RootEmptyState.tsx`, owned by the lane's parts work).

## Layout

`max-w-content-wide` page with the web h1, then one section capped at `max-w-content-measure` on a `border-t` rule: the Plainsawn `empty` motif (16:10, `max-w-content-form`, decorative), H2, body, one action.

## Components and tokens

| Piece | Kit | Tokens |
|---|---|---|
| Motif | kit `Image` with `src`/`darkSrc` from `motifImage('empty')` | painted in `structure`; transparent ground over `bg` |
| Heading | `H2` | `font-display text-2xl text-text` |
| Body | `P` | `text-lg text-text-muted` |
| Action | `RouteButton` (kit solid face, solito link) to `/shop` | `cta` / `on-cta`, `rounded-control`, 48px |

## The one solid action

Browse the shop. It is the only action on the page.

## States

| State | Shown |
|---|---|
| Signed out / signed in | Same empty state: there is no per-person feed to read |
| Loading, error, offline | None: nothing is fetched. The page is static and prerendered |
| Populated | Not built: no data source (STRIKE until a feed collection exists; recorded in the lane's DECISIONS rows) |

## Breakpoints

320/375: motif full column width, button below the body. 768+: the section stays at 36rem, left-aligned under the h1. Fold open: as 768.

# Not found and error: handoff

Skill: `design:design-handoff` (loaded). Sources: `apps/web/app/not-found.tsx`, `packages/app/screens/NotFoundScreen.tsx`, `packages/app/copy/not-found.ts`, `packages/payload/src/seed/content.ts`; `apps/web/app/error.tsx`, `apps/web/app/recovery-view.tsx`, `packages/app/screens/RecoveryScreen.web.tsx`, `packages/app/copy/recovery.ts`. Web only; fold postures do not apply on web, foldables are W4.

## Grid and widths

| Screen | Container | Art | Actions |
|---|---|---|---|
| 404 | inside `WebShell` via `NotFoundView` > `not-found-page.tsx` (header, nav, footer); `StorefrontPage`, `max-w-content-wide self-center px-4 md:px-10 pt-8 pb-24` | `EmptyState` illustration slot `max-w-content-form` (28rem), art at 1280:720 | `flex-row flex-wrap justify-center gap-3`: wraps to two rows at 320 / 375, one row from 768 |
| Error | no shell (root `error.tsx` replaces the segment); `Main flex-1 items-center justify-center bg-bg px-4 py-16`, `Section role="alert" max-w-content-wide` | same slot, art at 640:400 | one `Button` |

At every width `EmptyState` is centred with `p-10` and a `max-w-content-form` description; 1024 and 1440 add only empty margin around it.

## Tokens

`bg`, `text`, `text-muted`, `cta` / `on-cta`, `border-strong` (outline action), `focus`; radius `rounded-control` (buttons). The motif PNGs carry their own light and dark sources (`SchemeArt`), swapped by `Image darkSrc`.

## Components

| Element | Kit component | Variant / props |
|---|---|---|
| 404 metadata | Next `metadata` | `title: notFoundCopy.title`, `robots: { index: false }` |
| 404 body | `EmptyState` | `art={motifImage('not-found')}`, `title`, `description` |
| 404 primary | `LinkButton` | solid (default), `words.action` |
| 404 secondary | `LinkButton` | `variant="outline"`, `words.secondary` (from the page's first `cta` block) |
| Error body | `EmptyState` | `art={motifImage('empty')}`, `title={recoveryHeading}`, `description={recoveryBody}` |
| Error action | `Button` | solid, `onPress={retry}` (Next's `reset`) |

## States

| State | Renders |
|---|---|
| 404, Payload read in flight | `FALLBACK` words from `notFoundCopy` (server HTML and first paint) |
| 404, Payload `not-found` page ready | hero heading, body, action; first `cta` block's action as the secondary. If the hero has no action, `FALLBACK` is used whole |
| 404, Payload down or page missing | `FALLBACK` (no error shown: the 404 never depends on the CMS) |
| 404, page has no `cta` block | primary action only |
| Error | `RecoveryScreen`; error reported by `captureBoundaryError` in `RecoveryView`; message never shown |
| Error, recovery chunk fails to load (offline) | `error.tsx`'s lazy import throws to Next's built-in global error page |
| Signed-out | Not applicable |

The error screen's words are bundled (`copy/recovery.ts`); nothing on the failure path reads the network except the lazy JS chunk.

CTA for this view: 404, "Back to the shop" (`LinkButton` solid) with "Search furniture" outline beside it. Error, "Try again" (`Button` solid), the only control.

Update while this lane ran: `not-found.tsx` no longer renders `ShellLayout`. It renders `NotFoundView` (`apps/web/app/not-found-view.tsx`), which holds only a `lazy` import of `not-found-page.tsx`; that page renders `WebShell` around `NotFoundScreen` with both nav models. `not-found.tsx` imports `./globals.css` itself. Next puts the root not-found boundary in every route's first-load JS, so the shell, the screen, `EmptyState` and the motif now load only once an address has missed (`Suspense fallback={null}` until then). There is no `TopLoader` on the 404.

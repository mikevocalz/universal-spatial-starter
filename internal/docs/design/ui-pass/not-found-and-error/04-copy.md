# Not found and error: copy

Skill: `design:ux-copy` (loaded), then `no-ai-slop`. Voice rules: short, concrete, material-first, sentence case, no exclamation marks, no "elevate", "seamless" or "curated".

## Where the words live

- **404, live words: Payload** `pages` document `not-found`: `hero.heading`, `hero.body`, `hero.action` (label, href), and the first `cta` block's `action`. A merchant edits these.
- **404, fallback and seed: copy deck** `packages/app/copy/not-found.ts` (`notFoundCopy`). `seedContent` writes the Payload page from it once; the screen shows it before and without Payload.
- **404 document title**: `notFoundCopy.title` (deck only; not read from Payload).
- **Error: copy deck** `packages/app/copy/recovery.ts` (`recoveryHeading`, `recoveryBody`, `recoveryRetry`), shared with the native `ErrorBoundary` in `apps/mobile`. Never Payload: the failure path makes no data request.

## Strings on screen

| Screen | Element | Key | Text |
|---|---|---|---|
| 404 | Document title | `notFoundCopy.title` | Page not found |
| 404 | Title | `heading` / Payload `hero.heading` | This page is not here |
| 404 | Body | `body` / `hero.body` | The address may be mistyped, or the page was moved when a piece was renamed or retired. |
| 404 | Primary | `action.label` (`/shop`) / `hero.action` | Back to the shop |
| 404 | Secondary | `secondary.label` (`/search`) / `cta` action | Search furniture |
| 404 | Seeded, not rendered | `secondary.heading` / `secondary.body` | Looking for a piece? / Search finds it by name or material. |
| Error | Title | `recoveryHeading` | Something went wrong |
| Error | Body | `recoveryBody` | This screen stopped working before it finished. Try again. If it keeps happening, close and reopen the app or reload the page. |
| Error | Action | `recoveryRetry` | Try again |

## Changed in W3

- 404 strings are new (the route redirected before).
- Error strings unchanged; only the components that render them changed.

## Voice check

Passes: sentence case, no exclamation marks, no banned words, no blame on the shopper, no error detail shown.

Findings:
- `secondary.heading` and `secondary.body` are seeded into the Payload `cta` block but `NotFoundScreen.fromPage` reads only its `action`; a merchant editing that heading sees no change on the site.
- "Something went wrong" is generic; `recoveryBody` carries the specifics, which is acceptable for a screen that must not show the error.
- `recoveryBody` says "close and reopen the app or reload the page" on both platforms; the web reader does not need the app half.

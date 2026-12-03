# Not found and error: system

Skill: `design:design-system` (loaded). Diff and untracked files read from the W3 working tree.

## Token diffs

None in `packages/theme/tokens.ts`.

## Kit additions

None used here. `EmptyState`'s `art` slot and `@acme/assets/motif` came with W6 (PR #119) and W2 (PR #120).

## New files (untracked in the W3 tree)

- `packages/app/screens/NotFoundScreen.tsx`: `useLoad` + `fetchPage(contentOrigin(), 'not-found', surface)`, `fromPage` maps the page to `{ heading, body, action, secondary }`.
- `packages/app/copy/not-found.ts`: `notFoundCopy` (`title`, `heading`, `body`, `action`, `secondary`).
- Export entries in `packages/app/package.json`: `./screens/NotFoundScreen`, `./copy/not-found`.
- Seed: `seedContent` creates the `pages` document `not-found` (`surface: 'both'`, published, hero `impact: 'low'`, one `cta` block) when missing; the integration test now expects `pages: 2`.

## Variants used

`EmptyState` with `art`; `LinkButton` solid and outline; `Button` solid.

## Hardcoded values removed (before, after)

| File | Before | After |
|---|---|---|
| `apps/web/app/not-found.tsx` | `redirect('/')` | `metadata` + `NotFoundView` (lazy) > `NotFoundPage` > `<WebShell><NotFoundScreen /></WebShell>` |
| `RecoveryScreen.web.tsx` | `DomMain`, `DomSection`, `DomH1`, `DomParagraph`, `DomButton` from `@acme/ui/html/elements` (DOM-only, to keep react-native-web out of the chunk) | `Main`, `Section` from `@acme/ui/tw`; `EmptyState`; `Button` |
| `RecoveryScreen.web.tsx` | button `min-h-12 cursor-pointer self-start border-0 bg-cta px-7 ... focus-visible:outline-2 ...` | `Button` (kit solid face, `FOCUS_RING`, control radius) |
| `RecoveryScreen.web.tsx` | `DomH1 ... text-3xl font-bold` heading | `EmptyState` title (`Text`, `text-xl md:text-2xl`) |

## Notes

- The old web recovery screen avoided react-native-web so routes that never load it (`/_not-found` was one) stayed light. The new screen imports kit components built on `@acme/ui/tw`, so the recovery chunk now pulls react-native-web. It is still lazy (`error.tsx` holds only a `lazy` import), so first-load JS is unchanged; the chunk size: NOT VERIFIED (no build run in this lane).
- The 404's shell and screen sit behind a lazy import (`not-found-view.tsx`), so they are not in other routes' first-load JS; the 404 itself loads them after the boundary renders.

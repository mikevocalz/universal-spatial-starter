# Shell: system

Skill: `design:design-system` (loaded). Diff read from the W3 working tree; `WebShell.tsx` changed again during this lane (bag count and skip link now built from look constants instead of `Badge` and `LinkButton`, with comments citing first-load cost).

## Token diffs

None in `packages/theme/tokens.ts`.

## Kit additions used here

- `Script` in `packages/ui/html/elements.web.tsx`: `element('script')`. It takes its code as a text child; React escapes only `</script`, so no `dangerouslySetInnerHTML` is needed. Used by `Document.tsx`.
- `THEME_BOOTSTRAP` in `packages/theme/switch.web.ts`: the cookie-to-`data-theme` code, built from `THEME_COOKIE`, plain ES5.

## Variants used

Look constants from `control-look.ts`: `CONTROL_BASE`, `CONTROL_HEIGHT.md`, `CONTROL_SQUARE.md`, `LOOK_FACE.ghost`, `LOOK_FACE.solid`, `FOCUS_RING`, `LINK_TEXT`.

## Hardcoded values removed (before, after)

| Before | After |
|---|---|
| `Document.tsx`: `const THEME_SCRIPT = "try{var m=document.cookie.match(...app-theme=...)..."` and `<script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />` | `<Script>{THEME_BOOTSTRAP}</Script>`; the cookie name comes from `THEME_COOKIE` |
| `const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus'` | `const focus = FOCUS_RING` |
| icon links `relative flex h-11 w-11 items-center justify-center text-text hover:bg-surface-sunken` (square) | `iconControl` = `CONTROL_BASE CONTROL_SQUARE.md LOOK_FACE.ghost.face` (control radius) |
| bag count `absolute right-0 top-0 min-w-4 bg-cta px-1 ... text-on-cta` (the CTA colour on every page) | `absolute -right-1 -top-1 min-w-5 rounded-sm border border-text bg-text ... text-text-inverse` (ink chip, not `cta`) |
| skip link `bg-cta px-4 py-3 text-on-cta` (square) | `CONTROL_BASE CONTROL_HEIGHT.md LOOK_FACE.solid.face LOOK_FACE.solid.label` |
| strapline `text-xs uppercase tracking-widest` with literal `Furniture &amp; interiors` | `text-sm` / `text-xs` sentence case, `navigationCopy.strapline` |
| footer literals "Sofas, chairs, tables and lamps, made to order in the cloth, leather or wood you choose.", "ATELIER Studio+", "Back to top" | `navigationCopy.footerLine`, `footerMark`, `backToTop`; Back to top uses `LINK_TEXT` |
| primary nav hover `hover:border-accent` | `hover:border-border-strong`; `border-accent` only for the current page (accent is selection) |
| two `useState` (`menu`, `menuLoaded`) | `useInstanceStore` |

## Hardcoded values still present

- Nav `aria-label`s "Main navigation", "Shopping tools" and the drawer `label="ATELIER navigation"` are literals; `navigationCopy.primaryNav` ("Primary") and `actionsNav` ("Store") exist and are unused here.
- `max-w-[96rem]`, `min-h-[calc(100svh-5rem)]`, `pb-[max(1.5rem,env(safe-area-inset-bottom))]`: arbitrary values tied to header height and safe areas.
- Bag count is a copy of `Badge`'s inverse xs classes; if `Badge` changes, the copy does not follow.
- `Document.tsx` writes `<html>`, `<head>`, `<body>` directly: Next's root document needs them; the semantic-UI gate's treatment of this file: NOT VERIFIED.

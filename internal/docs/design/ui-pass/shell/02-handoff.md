# Shell: handoff

Skill: `design:design-handoff` (loaded). Source: `packages/app/screens/shell/WebShell.tsx` (`Brand`, `Utility`, `SiteFooter`, `WebShell`), `packages/app/copy/navigation.ts`, `apps/web/app/(shell)/layout.tsx`, `apps/web/app/Document.tsx`, `packages/theme/switch.web.ts`. Web only; fold postures do not apply on web, foldables are W4. The file was still being edited in the W3 tree while this was written; this describes it as read on 2026-12-02.

## Grid and widths

Outer `View id="atelier-top" className="atelier-website min-h-dvh"`; inner width `mx-auto w-full max-w-[96rem]`.

| Width | Header | Main | Footer |
|---|---|---|---|
| 320 / 375 | `min-h-20 flex-row justify-between px-4`: menu icon, brand; search and bag icons (wishlist, account `hidden md:flex`) | `min-h-[calc(100svh-5rem)]` | `px-5 pt-12`, link groups `grid-cols-2` |
| 768 (`md`) | `md:grid md:grid-cols-[1fr_auto_1fr] md:min-h-24 md:px-10`; strapline shown; primary nav `md:flex gap-7`; menu icon hidden; drawer closes (matchMedia `min-width: 768px`) | `md:min-h-[calc(100svh-6rem)]` | `md:px-10 md:pt-16`, `md:grid-cols-3` |
| 1024 (`lg`) | nav `lg:gap-9` | as 768 | `lg:flex-row lg:justify-between`, groups `lg:max-w-3xl` |
| 1440 | capped at 96rem | as 768 | as 1024 |

## Tokens

`bg` (header, page), `surface-raised` (drawer), `surface-sunken` (footer, icon hover), `text`, `text-muted`, `text-inverse` (bag count), `border` (rules), `border-strong` (nav hover underline, `LINK_TEXT`), `accent` (current nav underline: selection), `cta` / `on-cta` (skip link), `focus`; radius `rounded-control` (icon controls, skip link), `rounded-sm` (bag count), `rounded-xs` (footer links).

## Components

| Element | Built from | Props / classes |
|---|---|---|
| Skip link | `Link` | `CONTROL_BASE`, `CONTROL_HEIGHT.md`, `LOOK_FACE.solid.face` / `.label`; `-translate-y-24 focus:translate-y-0` |
| Brand | `Link` + `Text` | `aria-label={navigationCopy.brandLink}`, `FOCUS_RING` |
| Menu / close | `Pressable role="button"` | `CONTROL_BASE CONTROL_SQUARE.md LOOK_FACE.ghost.face`; `aria-expanded`, `aria-controls` |
| Primary nav | `Nav aria-label="Main navigation"` > `Link` | `border-b-2`, `border-accent` when current, `aria-current="page"` |
| Utilities | `Nav aria-label="Shopping tools"` > `Utility` | ghost icon control; bag label from `bagEmpty` / `bagOne` / `bagMany(n)` |
| Bag count | `Text aria-hidden` | `min-w-5 rounded-sm border border-text bg-text px-1 text-xs text-text-inverse` |
| Main | `Main id="main" tabIndex={-1}` | the one `main` on every storefront route |
| Drawer | `KineticDrawer` (lazy, `@acme/ui/motion-recipes/web`) | `id="atelier-website-menu"`, `label="ATELIER navigation"`, `w-80 bg-surface-raised` |
| Footer | `Footer` > `Nav aria-label={group title}` > `H2` + links | `bg-surface-sunken`, safe-area bottom padding |
| Back to top | `Link` | `LINK_TEXT`, `FOCUS_RING`, `rounded-xs` |
| Theme bootstrap | `Script` (kit, `packages/ui/html/elements.web.tsx`) in `<head>` | children `THEME_BOOTSTRAP` |

## States

| State | Renders |
|---|---|
| Anonymous / signed-in | `useShellStore` `signedIn` picks `model` or `signedInModel` |
| Bag empty / with pieces | no chip / chip with the count |
| Drawer closed / open | `menuLoaded` lazy-loads `KineticDrawer` on first open |
| Theme cookie set | `data-theme` on `<html>` before paint; else `system` |
| Before hydration | `SessionEffects` not mounted (`useSyncExternalStore` `onClient`) |

CTA for this view: none of its own. The skip link uses the solid face; it is off screen until focused, so a focused skip link and the page's CTA can both show the solid face for that moment.

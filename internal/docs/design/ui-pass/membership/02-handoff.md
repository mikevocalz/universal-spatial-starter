# Membership: handoff

Screens: `MembershipScreen` (`/account/membership`) and `MembershipPlansScreen` (`/account/membership/plans`), `packages/app/screens/membership/`. Both load lazily on web (`apps/web/app/(shell)/account/membership/lazy-screens.tsx`); the Suspense fallback is a `bg-bg` frame with `aria-busy`.

## Layout

- Page: `StorefrontPage`, `max-w-content-wide`, `px-4 md:px-10`, `pt-8 pb-24`, `gap-10` between blocks. Web prints the h1; native shows it in the stack header.
- Overview: one status `Section` at `max-w-content-measure` with a top `border-border` rule, then `PlanComparison` when the customer is not a member.
- Plans: `PlanCard` at `max-w-content-measure` (full width below it), then `PlanComparison`.
- `PlanCard` = kit `Card` (`surface="page"`, `rounded-media`, `border-border`, `bg-surface-raised`, `padded={false}`), an art band at the motif's own ratio (800 × 500, 16:10) with a bottom `border-border` hairline, then a body `p-5 md:p-8 gap-5`.

## Tokens

| Token / class | Use |
|---|---|
| `bg-bg`, `bg-surface-raised` | page, plan card |
| `rounded-media` (10px) | plan card (Card default) |
| `rounded-control` (8px) | every button (kit Button) |
| `border-border` | section rules, card edge, art hairline |
| `border-structure` | the signed-out note's left rule (was `border-accent`) |
| `text-text`, `text-text-secondary`, `text-text-muted` | heading, body, feature markers (`+` and `·`, were `text-accent`) |
| `bg-cta` / `text-on-cta` | the solid Button only |
| `font-display text-4xl tabular-nums lining-nums` | the price |

## Components

| Component | Props | Notes |
|---|---|---|
| `ActionButton` (membership/parts) | `label`, `variant` primary/secondary/quiet, `busy`, `busyLabel`, `disabled` | kit `Button` size lg: solid, outline, ghost. Busy shows the kit spinner and keeps focus (Button no longer sets `disabled` while loading) |
| `ActionLink` | `href`, `label`, `variant` | `RouteButton` from `account/parts`: solito `Link` with the kit control face, so native stays in-app |
| `Banner` (kit) | `tone`, `title`, `description`, `action`, `live` | replaces the local `Notice` |
| `PlanCard` | `labelledBy`, `busy`, children | kit Card + kit Image (`src` light, `darkSrc` dark, `alt=""`, `unoptimized`, `rounded={false}` inside the card's clip) |
| `PlanComparison`, `DetailsList`, `LegalLinks`, `LiveNote`, `RestoreNote` | unchanged API | `LegalLinks` takes `LINK_TEXT` |

## States and the one CTA

| Screen | State | Solid (CTA) | Others |
|---|---|---|---|
| Overview | checking | none | live note |
| Overview | free (`none`), can purchase | See Studio+ | Restore (ghost) |
| Overview | expired | Rejoin Studio+ | Restore (ghost) |
| Overview | active | none | Manage (outline), Restore (ghost) |
| Overview | cancelled, active until | Turn renewal back on | Restore (ghost) |
| Overview | billing issue / grace | none | banner action Update payment method (outline) |
| Overview | signed out | none | Sign in (ghost, or outline link) |
| Overview | unconfigured, headset | none | |
| Overview | server error | none | Try again (ghost) + live note |
| Plans | loading price | Join Studio+ (disabled until the offering is ready) | |
| Plans | ready, signed in | Join Studio+ for {price} a year | Restore (ghost) |
| Plans | signed out | Sign in (inside the structure-ruled note) | |
| Plans | purchasing / confirming | the same button, busy | |
| Plans | verifying | none | Check again (outline) in the info banner |
| Plans | pending, failed, offer error | none / unchanged | banners; offer error has Try again (outline) |
| Plans | confirmed | Back to membership (in MembershipConfirmed) | |
| Plans | already a member | none | Back to membership (outline) |
| Plans | web legal not published | none | the "enrolment unavailable" line |

## Breakpoints

| Width | Behaviour |
|---|---|
| 320, 375 | single column; plan card full width, art band 16:10 of the column; comparison stacked |
| 768 | `md:px-10`, card body `md:p-8`; comparison two columns (`md:flex-row`) |
| 1024, 1440 | card held at `max-w-content-measure`, left-aligned in `max-w-content-wide` |
| Fold (open, 2 panes) | the app shell owns pane split; the screen renders as at 768 inside its pane. NOT VERIFIED on a device (W7) |

## Motion

`MembershipConfirmed` keeps its Kinetrell reveal (`ConfirmationReveal`); nothing else animates. Reduced motion is handled inside the recipe.

# /account: handoff

Component: `AccountScreen` (`packages/app/screens/account/AccountScreen.tsx`), framed by `AuthPage` and `AuthSection` from `packages/app/screens/account/parts.tsx`. Route: `apps/web/app/(shell)/account/page.tsx` (plus `SquareAccountEntryLazy`, owned by the Square PRs #113/#114, not changed here).

Skill: `design:design-handoff` (knowledge-work-plugins design 1.2.0), loaded.

## Layout

| Breakpoint | Column | Notes |
|---|---|---|
| 320, 375 | full width minus `px-4` | provider buttons full width; rows stack |
| 768 | `max-w-content-measure`, `md:px-10` | same single column, centred |
| 1024, 1440 | `max-w-content-measure`, centred in the shell | the page never widens past the measure: a form column, not a dashboard |
| Fold (folded / open) | as 375 / 768 | the column follows the available width; no two-pane split |

Vertical rhythm: `gap-8` between sections, each section opens with `border-t border-border pt-8` and an `H2`. Web carries the page `H1` (`text-4xl md:text-5xl`); native shows it in the stack header.

## Tokens

| Token | Use |
|---|---|
| `bg` | page |
| `surface-raised` + `border` | account rows |
| `surface-sunken` | row hover, skeleton blocks |
| `text`, `text-muted` | row label, row note, signed-in details |
| `cta` / `on-cta` | the one solid action per state (below) |
| `border-strong` | outline buttons |
| `focus` | the focus ring (kit Button) and the inner outline on rows |
| radius `media` (10px) | rows; `control` (8px) on every button; `sm` on skeleton lines |

## Components

| Part | Kit component | Props |
|---|---|---|
| Sign-in methods | `AuthProviderButton` ×4 | `provider` passkey / apple / google / email, `intent="sign-in"`, `loading`, `disabled` while any one is busy, `supported` hides passkey, Apple or Google where the device cannot use them |
| Errors | `ErrorMessage` | `message` |
| Session failed, unverified, success notices | `Banner` | `tone` danger / info / success, `live="alert"` on the session failure |
| Actions | `ActionButton` (kit `Button`, `size="lg"`) | `look` primary → `solid`, secondary → `outline` |
| Links | `TextLink` (`LINK_TEXT`) | create account |
| Loading | `SessionSkeleton` (kit `LoadingSkeleton`) | `label` |
| Rows | solito `Link` around a `rounded-media` raised `View` | label + note |

## States and the one CTA

| State | What shows | Solid (CTA) |
|---|---|---|
| Loading (session pending) | `SessionSkeleton`, rows | none |
| Session read failed | danger `Banner` with Try again, rows | Try again |
| Signed out | chooser: passkey, Apple, Google, email (`AuthProviderButton`, Apple drawn ink-on-page, the rest outline faces), Create an account link, rows | none of the kit buttons is `solid`; the Apple face is the provider's required inverse, not the CTA colour |
| Signed out, provider error (`?error=`) | the same plus `ErrorMessage` above the methods | as above |
| Signed in, no passkey | profile, passkeys (Add a passkey), sign out, rows | Add a passkey |
| Signed in, has passkey | Add a passkey drops to outline | none; Sign out is outline |
| Signed in, email unconfirmed | info `Banner` with Send the link again (outline) | Add a passkey (if none) |
| Just verified (`?verified=1`) | success `Banner` in the profile section | as above |
| Offline | the session read fails, so the danger banner shows; the rows still navigate | Try again |

## Interactions

- Rows: hover `bg-surface-sunken`; keyboard focus draws the `focus` outline inside the row (`-outline-offset-2`), since the anchor takes focus.
- Buttons: the kit press state (`active:scale-[0.98]`, off under reduced motion). While loading the button keeps focus and stays announced as busy (`aria-busy`); presses are blocked.
- While a provider round trip is redirecting, every method stays disabled so a second tap cannot start a second flow.

## Edge cases

- Long names: `signedInHeading` uses the trimmed name; an empty name reads "Your account".
- Long email: selectable text wraps; never truncated.
- Passkey count unreadable: "We could not load your passkeys just now." in the live region; the Add button stays available.

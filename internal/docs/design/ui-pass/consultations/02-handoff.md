# Consultations: handoff spec

Skill: `design:design-handoff` (loaded). Screens: `packages/app/screens/inbox/ConsultationsScreen.tsx`, `CallScreen.tsx`, `CallRoom.web.tsx`, `CallRoom.native.tsx`; frame `InboxPage` (call uses `wide`).

## Layout

- `/consultations`: `max-w-content-measure` column, intro paragraph, then sections on `border-t` rules: Your consultations, Book a time (customers), Offer a time (advisors).
- `/consultations/[id]/call`: `max-w-content-wide` (72rem). Tiles stack on phones and sit side by side from `md` (`md:flex-row`, each `md:flex-1`), 16:9 (`aspect-video`).

## Tokens

| Token | Use |
|---|---|
| `rounded-media` | Video tiles (`overflow-hidden`) |
| `rounded-control` | Name chip on tiles, buttons, options |
| `surface-sunken` | Tile ground before video arrives |
| `bg` + `text` | Name chip |
| `cta` | Join (list row or call screen) or Offer, never both solid |
| `accent` | Chosen topic or length in OptionPicker; focus ring |

## Components

| Component | Use |
|---|---|
| `RouteButton` | Join call from a booking row |
| `ActionButton` (kit `Button`) | Book (outline), Cancel / Keep it (outline), Offer this time (solid unless a call can be joined), Join/Rejoin on the call screen (solid), camera and mic (outline), Leave call (solid) |
| `ChoiceGroup` → `OptionPicker layout="cards"` | Talk to (A designer, Sales); Length (30, 45, 60 min) |
| `CalendarDatePicker`, `CalendarTimePicker` | Offer a time |
| `TextField` | Offer note (240) |
| `EmptyState` + `motifImage('empty')` | Nothing booked |
| `LoadingSkeleton` via `SessionSkeleton` | Session, bookings, open slots |
| `ErrorMessage` in `LiveStatus` | Every failure |
| `LINK_TEXT` | Open conversation, Back to consultations |

## The one solid action per state

| Route | State | Solid |
|---|---|---|
| `/consultations` | signed out | Sign in |
| `/consultations` | customer, a booking joinable now | Join call (row); Book stays outline |
| `/consultations` | customer, nothing joinable | none on the list; each open time has an outline Book. A booking flow with no single primary is deliberate: every slot is an equal choice |
| `/consultations` | advisor | Offer this time, demoted to outline while a booking can be joined, so Join stays the one solid |
| `/consultations/[id]/call` | ready, joining, left | Join call / Rejoin |
| `/consultations/[id]/call` | in call | Leave call; camera and mic outline |

## States

| State | `/consultations` | call |
|---|---|---|
| Loading session | skeleton | skeleton labelled "Connecting…" |
| Signed out | `SignedOutNotice` with the intro as body | heading and Sign in |
| Loading | skeleton in each list | "Connecting…" in a live region |
| Error | `ErrorMessage` per section; booking errors re-read the list | join error above the Join button; device error "Allow camera and microphone access to join the call." |
| Empty | Your consultations: `EmptyState` with motif. Book a time: `noSlots` sentence | Waiting: "Waiting for the other person to join" |
| Populated | booking rows with time, who, notes, Join or "Opens at …", Cancel, Open conversation | two labelled tiles |
| Confirm | Cancel asks first (`confirmCancel`) with Cancel and Keep it | n/a |
| Left | n/a | "You left the call." and Rejoin |
| Offline | list read fails → error; the minute timer keeps retrying | Fishjam connection status stays "Connecting…" |

## Breakpoints

| Width | Behaviour |
|---|---|
| 320, 375 | Row actions wrap (`flex-row flex-wrap gap-3`); tiles full width, stacked; call controls wrap |
| 768 | Offer date and time side by side (`md:flex-row`); tiles side by side |
| 1024, 1440 | List column 36rem; call 72rem |
| Fold open | As 768; no posture-specific layout |

## Motion

None added; `EmptyState` entrance is the kit's Kinetrell fade, off under reduced motion.

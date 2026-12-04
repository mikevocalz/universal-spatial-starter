# Consultations: system notes

Fallback: Brad Frost, Nathan Curtis.

| Where | Before | After |
|---|---|---|
| Join call link | page-local `bg-cta` view, square | `RouteButton` (kit control face, solito link) |
| Book (per open slot) | solid, one per row | outline: several solids in one list broke "one CTA per view" |
| Cancel confirm | solid | outline; the destructive step is told by its confirm sentence |
| Offer this time | always solid | solid unless a booking is joinable (`primary` prop on `OfferPanel`) |
| Topic and length | `ChoiceChip` (square) | kit `OptionPicker` cards |
| Open conversation / Back to consultations | `underline`, square focus | `LINK_TEXT`, `rounded-xs` focus box |
| Video tiles | square | `rounded-media overflow-hidden` |
| Tile name chip | square `bg-bg` | `rounded-control bg-bg` |
| Nothing booked | one muted sentence | kit `EmptyState` with the `empty` motif and `mineEmptyBody` |
| State | bare `useState` ×18 across BookingRow, BookPanel, OfferPanel, ConsultationsScreen, CallScreen, CallRoom web and native | Zustand instance stores (`useFields`, `useInstanceStore`) |

Hardcoded values: none found (no hex, no arbitrary radius, no inline string).

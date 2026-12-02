# Spaces: system notes

| Before | After | Why |
|---|---|---|
| Square `bg-cta` link views (sign in, start, notices) | `RouteButton` | one button system; F1 |
| Every start option solid | one solid when the list is empty, outline after | one CTA per view |
| `SMALL` hand-built pressable | kit `Button` outline sm | decision 5 |
| Square room, piece and picker rows | `rounded-media` / `rounded-control` | radius roles |
| `text-text underline` links | `LINK_TEXT` | kit link look |
| Empty list as an H2 and a paragraph | kit `EmptyState` with the `empty` motif | W3 rule: empty states use EmptyState with motif art |
| `useState` (dialog loaded) in `RoomActions` | the instance store (`dialogLoaded`) | decision 8 |
| FloorPlan `#000000`, `#1c1a17` | `mono.black`, `semantic.text.light` | colour gate (two baseline entries removed) |
| FloorPlan selection fill from `cta` | from `accent` | accent is selection |

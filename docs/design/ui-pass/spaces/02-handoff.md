# Spaces: handoff

Screens: `SpacesScreen` (`packages/app/screens/roots/SpacesScreen.tsx`), `RoomEditorScreen` (`packages/app/spaces/RoomEditorScreen.tsx`), `FloorPlan` (Skia, `@acme/ui/floor-plan`).

## Layout

- Page: `max-w-content-wide`, `px-4 md:px-10`, `pt-8 pb-24`, `gap-10`. Web h1 "Studio" (`spacesCopy.webTitle`).
- List: `Section` with a `border-border` top rule and H2 "Your rooms"; rows `gap-3`, each a `rounded-media` raised card (`min-h-16`, `px-4 py-3`, `border-border`, hover `surface-sunken`) with name, summary and an optional kit `Badge`.
- Start options: `gap-6`, side by side from `md`.
- Editor: plan `lg:basis-7/12` left, sections right (`lg:sticky lg:top-6`); stacked below `lg`.

## Components

| Component | Variant | Notes |
|---|---|---|
| `RouteButton` | primary / secondary | sign-in, start options, editor notices |
| `ActionButton` (account/parts → kit Button lg) | solid / outline | Save (solid), Add room to bag, Add a piece, Delete, Retry (outline) |
| kit `Button` | `outline`, `sm` | nudge and turn controls (`Small`), Remove |
| kit `EmptyState` | `art={motifImage('empty')}` | empty list, title "No rooms yet" under the section H2 |
| kit `Badge`, `Banner`, `Select`, `Switch`, `TextField`, `Textarea`, `ConfirmDestructive` | defaults | unchanged |
| Piece row | `rounded-media`, `border-accent` when selected | accent = selection |
| Picker row | `rounded-control` | a pressable row |
| Picker group | `rounded-media` raised panel | |

## States and the one CTA

| Screen | State | Solid | Others |
|---|---|---|---|
| List | session pending / loading | none | kit skeleton |
| List | signed out | Sign in | |
| List | load failed | Try again | |
| List | empty | Start a room | Measure with the camera (outline, native only) |
| List | has rooms | none | Start a room, Measure (outline); Studio+ gate: See Studio+ (outline) |
| Editor | signed out | Sign in | |
| Editor | not found | Back to Spaces | |
| Editor | load failed | Try again | |
| Editor | ready | Save room (disabled while clean) | Add room to bag, Add a piece, Delete room (outline); nudges (outline sm) |
| Editor | saving / adding | the same buttons, busy | |
| Editor | save failed | Save | banner with a `LINK_TEXT` link (Sign in / See Studio+) |

## Breakpoints

| Width | Behaviour |
|---|---|
| 320, 375 | one column; start options stacked; editor plan above its sections; nudges wrap |
| 768 | start options side by side |
| 1024, 1440 | editor two columns, sections sticky |
| Fold | as 768 inside the pane; NOT VERIFIED on a device |

## Floor plan colours

`selected` fill is now the accent at 22% (was the CTA colour); the shadow uses `semantic.text.light` in light and `mono.black` in dark, both from `@acme/theme` (no hex in the app).

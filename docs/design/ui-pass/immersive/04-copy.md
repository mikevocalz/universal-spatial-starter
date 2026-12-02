# Immersive: copy

Skill: `design:ux-copy` (loaded), then `no-ai-slop`. Voice rules: short, concrete, material-first, sentence case, no exclamation marks, no "elevate", "seamless" or "curated".

## Where the words live

Every string on this screen is a literal in code. None is in a copy deck or in Payload. That breaks the spec rule "strings in copy decks/Payload"; it predates W3 and W3 did not move them.

## Strings on screen

| Element | Source (file, literal) | Text |
|---|---|---|
| Document title | `apps/web/app/(shell)/immersive/page.tsx` `metadata.title` | Immersive Workspace |
| Eyebrow | `screens/parts.tsx` `ScreenFrame` | Spatial systems lab |
| H1 | `ImmersiveScreen.tsx` `ScreenFrame title` | Immersive Workspace |
| Purpose | `ImmersiveScreen.tsx` `ScreenFrame purpose` | One object on an orbit. Tap or click it to change its material. |
| Status chip | `screens/parts.tsx` `Badge label` | Live workspace |
| Panel label | `ImmersiveScreen.tsx` `Panel label` | Orbit Lab |
| Action | `ImmersiveScreen.tsx` | Open Orbit Lab / Close Orbit Lab |
| Panel note | `ImmersiveScreen.tsx` | `immersiveCopy.hostedBeside` / `hostedInline`: On a headset these controls open in their own window beside the stage. / In a browser the controls stay here, beside the stage. (round 2: moved to `copy/immersive.ts` and rewritten) |
| Stage label | `ImmersiveScreen.tsx` `SceneFrame aria-label` | Orbit stage |
| Caption | `ImmersiveScreen.tsx` | `immersiveCopy.stageHeading` / `stageBody`: One object, ready to turn / Open Orbit Lab to turn it and try another material. (round 2) |

## Changed in W3

The "Live workspace" chip lost its forced uppercase and wide tracking (`uppercase tracking-[0.18em]`) by moving to `Badge`. The eyebrow "Spatial systems lab" keeps `uppercase tracking-[0.24em]`.

## Voice check

- Title case in "Immersive Workspace", "Orbit Lab" and "Live workspace" mixes title and sentence case; the storefront rule is sentence case. "Orbit Lab" reads as a product name and can stay capitalised if it is one.
- "interactive material study in three-dimensional space" is abstract; "the material sample in 3D" says the same thing.
- No exclamation marks, no banned words.

## Proposed deck

A `packages/app/copy/immersive.ts` (`immersiveCopy`) with keys `title`, `eyebrow`, `purpose`, `status`, `panelLabel`, `open`, `close`, `hostedNote`, `inlineNote`, `stageLabel`, `readyHeading`, `readyBody`. Not created in this lane: W3 writes docs only here.

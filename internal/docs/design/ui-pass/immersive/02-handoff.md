# Immersive: handoff

Skill: `design:design-handoff` (loaded). Source: `packages/app/screens/ImmersiveScreen.tsx`, `packages/app/screens/parts.tsx` (`ScreenFrame`, `Panel`, `ActionButton`), `packages/ui/layout/SceneFrame.tsx`, `packages/ui/skia-wasm` (`SkiaWasmCanvas`, `orbitScene`). Web only; fold postures do not apply on web, foldables are W4.

## Grid and widths

`ScreenFrame`: `ScrollView flex-1 bg-ink-950`, content `mx-auto max-w-4xl px-4 py-7 md:px-6 md:py-10 gap-8`. The split is measured, not a breakpoint: `useLayoutSize`, `split = size.width >= 720`.

| Width | Layout |
|---|---|
| 320 / 375 | stacked: `Panel` full width, then the square stage |
| 768 | split (content width above 720): panel `width: 256`, stage `width: size.width - 272` |
| 1024 / 1440 | split, content capped at `max-w-4xl` (56rem) |
| Meta spatial windows host | `ForkSpatialLayout panel={controls}`: the host places the panel beside the stage |

## Tokens

Night lab surface (not the ATELIER role map): `ink-950`, `ink-900/90`, `ink-800`, `ink-700/80`, `silver-50`/`300`/`400`, `royal-300`/`400`/`500`, `shadow-card`, `shadow-glow-royal`, `NIGHT_SCHEME`; radius `rounded-media` (Panel), `rounded-surface` (SceneFrame), `rounded-control` (fallback tile, caption plate), `rounded-sm` (fallback inner square).

## Components

| Element | Kit component | Variant / props |
|---|---|---|
| Frame | `ScreenFrame` | `title="Immersive Workspace"`, `purpose` literal; title is `Text role="heading" aria-level={1}` |
| Status chip | `Badge` in `NIGHT_SCHEME` | `label="Live workspace" tone="neutral" size="sm"` |
| Panel | `Panel` | `label="Orbit Lab"`, `rounded-media`, `StatusDot tone="info" size="sm"` in the header |
| Action | `ActionButton` > `Button` in `NightScope` + `NIGHT_SCHEME` | `tone` default (solid), `fullWidth` |
| Stage | `SceneFrame` | `role="region" aria-label="Orbit stage" aspect="square" surface="night"` |
| Orbit | `SkiaWasmCanvas` | `setup={orbitScene} params={{ speed: 0.125 }}`, `fallback={orbitFallback}` |
| Fallback | `View` tile | `rounded-control border border-royal-300 bg-royal-500/20 shadow-glow-royal`, inner `rounded-sm bg-royal-400` |
| Caption | `View` | `rounded-control bg-ink-950/80 p-3` |
| Lab open | `SpatialViroExperience` | `onExit={() => setOpen(false)}` |

## States

| State | Renders |
|---|---|
| Closed, WebGPU | Skia (Graphite on WebGPU) orbit + caption |
| Closed, no WebGPU | `orbitFallback` view + caption |
| Opening on a headset | `enterImmersive()`; on `true`, analytics events and no local state change |
| Open | `SpatialViroExperience`, button reads "Close Orbit Lab" |
| Error, empty, signed-out, offline | Not handled by this screen; the renderer owns its own failure |

State: `useOrbitStore` (Zustand) `open` / `setOpen`.

CTA for this view: "Open Orbit Lab" (`ActionButton` renders the kit `Button`, solid, on the night face). It is the only button on the screen.

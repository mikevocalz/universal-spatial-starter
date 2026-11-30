# Rive: native artwork, interactive panels, games and HUD

> **Implementation guide.** Rive is a **renderer**, not automatically a Game Layout. `@acme/spatial` exports `RivePanel`, `RiveStage` and `SpatialRivePanel` today. Native uses `@rive-app/react-native` and web uses `@rive-app/react-webgl2`. The other Rive components named here are planned. Props for the shipped ones are in [Components](COMPONENTS.md).

[Docs index](README.md) · [Layout system](LAYOUT_SYSTEM.md) · [Kinetrell](KINETRELL_MOTION.md)

## Rive in this architecture

| Content | Renderer | Host |
| --- | --- | --- |
| Animated button | Native Rive or Rive web runtime | Expo native component shell / DOM |
| Interactive Rive panel | Rive artboard and state machine | Adaptive pane or OS spatial window |
| Rive mini-game | Rive state machine + typed game commands | Game Layout's central stage |
| Rive HUD | Rive state machine with data binding | End panel / inspector / in-stage HUD |
| World-space artboard | `SpatialRivePanel`, which draws the Viro fork's `ViroRivePanel` (native offscreen renderer and texture bridge) | Viro scene on native. The Orbit Lab scene uses it. No headset run is recorded in `docs/evidence` yet |

A React Native `RiveView` nested in JSX **does not** become a Viro node merely through nesting. Native offscreen rendering, texture ownership, pointer mapping and teardown require explicit work. `SpatialRivePanel` takes `.riv` bytes and hands them to the fork's `ViroRivePanel`; on web, and without bytes, it shows a labelled placeholder instead. Don't advertise the world-space path as tested until it renders on a headset.

## Runtime ownership

- **Rive runtime** owns artboards, nested animation, state-machine transitions and rendering of `.riv` content.
- **Zustand** holds authoritative application state (scores, selection, panel visibility and game rules). Use typed Rive events to dispatch commands; do not make Rive the only database of product state.
- **Kinetrell** owns presentation of the containing panel, route and inspector. Never animate one property from Rive and Kinetrell at the same time.
- **Spatial host** owns OS windows, native SwiftUI/Compose panes or Viro world surface. Rive does not create Meta `SpatialWindow` instances on its own.

## Component catalog

Shipped in `@acme/spatial`:

- `RivePanel`: a `.riv` bound to a typed contract from `@acme/assets/rive`, with loading and error states.
- `RiveStage`: a `.riv` played by artboard and state machine name, with no bindings.
- `SpatialRivePanel`: a Rive panel in a Viro scene.

Planned: `RiveButton`, `RiveToggle`, `RiveSlider`, `RiveCard`, `RiveGameStage`, `RiveHUD` and `RiveSpatialSurface` should be separate, documented components/capabilities. Require meaningful `accessibilityLabel`, pressed/disabled/focus semantics for controls. Use the actual Rive native runtime, not a WebView surrogate for native button behavior.

## Hybrid example

The Hybrid lab (`packages/app/screens/HybridScreen.tsx`) puts native controls beside a `RivePanel`:

```tsx
<RivePanel
  source={riveFiles.signalStudio}
  contract={riveContract.signalStudio}
  values={{ mode, intensity, playing: animate }}
  label={`Signal rings: ${MODE_COPY[mode]} at intensity ${intensity}, ${animate ? 'moving' : 'held still'}.`}
  aspectRatio={640 / 400}
/>
```

A `SpatialStandardLayout` with `StandardPanel` slots is still a design goal, not an export.

## Game example

The Game lab (`packages/app/screens/GameScreen.tsx`) uses three `RivePanel`s: `gameControls` for the start and pause control, `pulseCatch` for the stage and `gameHud` for the score. Each also has a plain native form, picked with the Interface control. The controls panel fires its `press` trigger into the same handler the native button uses:

```tsx
<RivePanel
  source={riveFiles.gameControls}
  contract={riveContract.gameControls}
  values={{ status: game.status }}
  triggers={{ press: pressPrimary }}
  label={primary}
  aspectRatio={240 / 64}
/>
```

`SpatialGameLayout`, `GamePanel`, `RiveGameStage` and `RiveHUD` are planned.

## Asset and binding standards

- Rive sources live in `packages/assets/rive-src/` (Rive CLI projects, see its README). `pnpm rive:build` writes the `.riv` files to `packages/assets/rive/` and `apps/web/public/rive/`, plus `manifest.json`. The names app code binds to are in `packages/assets/rive/contract.ts`, and `pnpm verify:rive` checks the committed files against it.
- Prefer typed View Models and Rive data binding. Avoid magic strings scattered through screens; centralize `.riv` names, artboard/state-machine identifiers and event contracts.
- Differentiate loading, missing artboard, invalid state machine, runtime failure, and ready states; show real errors instead of an invisible stage.
- `RivePanel` takes a `RiveFileRef`: a Metro asset number on native, a same-origin URL on web (`riveFiles` in `@acme/assets/rive`). Verify the installed runtime version before you change this.
- Sane defaults: `contain` for HUD, intentional `cover` for decorative fills, explicit pixel-density/render-target strategy for immersive.
- Asset preloading is permitted when declared; don't leak a native file/player per rerender.

## 30-second game demonstration

Built as Pulse Catch on `/game` (`packages/app/game/pulse-catch.ts`, `SESSION_MS = 30_000`). One simple, complete loop: **watch the ring → catch it in the band → earn points → finish at 30 seconds → replay**. The center game uses a Rive state machine; native controls on left and native/Rive HUD on right. Score, timer and result remain readable without animation. Leaving the app or the browser tab pauses a running session. Touch works everywhere. On web the keyboard works too: Space catches, P pauses, Enter starts. Controller input is not wired yet. Game must remain usable on compact phones without requiring three visible panels.

## Native immersive bridge checklist

1. Confirm the platform renderer can supply a shareable texture/render target compatible with ViroCore's backend.
2. Allocate/manage the renderer lifetime on its owning thread; expose a ready native session handle, not a partially initialized object.
3. Define texture pixel size, color space, alpha composition, depth mode and sync/fence behavior.
4. Map gaze/pinch/controller/raycast UV into artboard coordinates with correct aspect fit and rotation.
5. Forward discrete state-machine inputs/events; control rate of layout/game updates. World anchors remain engine-owned.
6. Explicit `stop`/`dispose`, idempotent teardown and tests for remount, device loss, app background and failed init.
7. Run physical Quest/PICO/visionOS as appropriate. Browser unit tests cannot establish native compositing support.

## GPU Canvas and performance

Rive GPU Canvas capabilities differ by runtime. Gate effects using runtime capability evidence, test artboards on each target, and provide **visual quality degradation only where optional effects are concerned**. Do not silently substitute prerecorded animation for required interactivity. Record GPU utilization, startup/load latency, artboard count and memory before/after disposal. Avoid unnecessary separate WebGL contexts for each simple button.

## Accessibility

Interactive Rive graphics are **not automatically semantic native buttons**. Expose a native interaction wrapper with accessible label, role, disabled/pressed state, focus, keyboard/controller path and reduced-motion outcomes. Announce game status via native accessibility rather than relying on tiny text baked into artwork. Ensure Rive content is optional for understanding critical app data.

## Debugging and docs

Provide a Storybook story for each control, every `.riv` asset, and one full hybrid/game integration fixture. Record expected View Model properties/events and show examples of success, failure and teardown. Keep a small catalog of required artboards and screenshots. Never claim that an offscreen Rive/Viro host exists merely because interfaces compile.

Sources: [Rive React Native docs](https://rive.app/docs/runtimes/react-native/react-native) · [Rive docs index](https://rive.app/docs/llms.txt) · [Viro External contracts](https://github.com/mikevocalz/viro-external/tree/main/packages/xr-platform-contract/src/rive.ts).

# Component catalog and API contracts

The public React API must be specific, typed and discoverable. **Margelo's [api-design skill](https://github.com/margelo/react-native-skills/tree/main/skills/api-design) is a merge gate**, not a suggestion. Native technology belongs behind components or explicit resources.

## Catalog

These are the components the packages export today, with the props from their source.

| Family | Export | Package | Responsibility |
| --- | --- | --- | --- |
| Adaptive | `AdaptivePanes` (also exported as `SplitView`), with `.Column` and `.Inspector` | `@acme/ui/adaptive-panes` | Width- and fold-driven list, detail and inspector panes |
| Rive | `RivePanel` | `@acme/spatial` | A `.riv` bound to a typed view-model contract |
| Rive | `RiveStage` | `@acme/spatial` | A `.riv` played by artboard and state machine name, with no bindings |
| Engine | `SpatialRivePanel` | `@acme/spatial` | A Rive panel placed in a Viro scene |
| Engine | `OrbitLabScene` | `@acme/spatial` | The Orbit Lab Viro scene |
| Camera | `CameraLab` | `@acme/camera` | Full-screen Camera Lab overlay with on-device detection |

### AdaptivePanes / SplitView

`AdaptivePanes` and `SplitView` are the same component. Children are up to two `SplitView.Column` elements and one `SplitView.Inspector`; both take only `children`.

| Prop | Type | Notes |
| --- | --- | --- |
| `children` | `ReactNode` | The columns and the inspector |
| `detail` | `ReactNode` | Detail pane content. Omitted, the detail pane is empty |
| `topColumnForCollapsing` | `'primary' \| 'supplementary' \| 'secondary'` | Which pane shows once collapsed. Defaults to the leading column |
| `showInspector` | `boolean` | Slides the inspector open where the size class allows one |
| `detailOpen` | `boolean` | Host-owned detail visibility. Overrides the resolved policy |
| `primaryWidthDp` | `number` | Fixed primary pane width in dp |
| `supplementaryWidthDp` | `number` | Fixed middle pane width in dp |
| `paneControls` | `boolean` | Draws the pane toggles above the detail. Default `true` |
| `canGoBack` | `() => boolean` | Android Back hands off to the detail navigator when this returns true. Default `() => false` |
| `ref` | `Ref<AdaptivePanesCommands>` | `show(column)` brings a column on top |

No app screen mounts it yet; Storybook renders it in `packages/ui/SplitView.stories.tsx`. The policy, fold handling and platform notes are in [packages/ui/adaptive-panes/README.md](../packages/ui/adaptive-panes/README.md).

### RivePanel

`RivePanel<C extends RivePanelContract>` loads a `.riv` and binds it to one contract from `@acme/assets/rive` (`riveContract`). Native uses `@rive-app/react-native`; web uses `@rive-app/react-webgl2`. The Hybrid and Game labs use it.

| Prop | Type | Notes |
| --- | --- | --- |
| `source` | `RiveFileRef` (`number \| string`) | Metro asset number on native, same-origin URL on web. `riveFiles` in `@acme/assets/rive` has both. Changing it reloads the file |
| `contract` | `C` | Artboard, state machine, view model and property kinds |
| `values` | `RivePanelValues<C>` | Written into the view model on load and on every change |
| `triggers` | `RivePanelTriggers<C>` | Optional callbacks for trigger properties the artwork fires |
| `label` | `string` | Accessible description. Rive content has no semantics of its own |
| `aspectRatio` | `number` | Artboard width over height |
| `className` | `string` | Optional |

The frame lays loading and error copy over the canvas (`RivePanelStatus`: `loading`, `ready`, or `error` with a `message`).

### RiveStage

| Prop | Type | Notes |
| --- | --- | --- |
| `source` | `string` | File URL or URI |
| `artboard` | `string` | Optional |
| `stateMachine` | `string` | Optional |
| `autoplay` | `boolean` | Default `true` |
| `height` | `number` | Default `280` |
| `className` | `string` | Optional |

### SpatialRivePanel

Renders the Viro fork's `ViroRivePanel` inside a Viro scene on native. Without `bytes`, or when the fork bridge is missing, it shows a labelled placeholder quad. The web fork always shows a placeholder, because web Rive runs outside the Viro canvas.

| Prop | Type | Native default |
| --- | --- | --- |
| `bytes` | `ArrayBuffer` | none (placeholder) |
| `bindings` | `SpatialRiveBindings` | none |
| `artboard` | `string` | file default |
| `stateMachine` | `string` | `'Main'` |
| `position` | `[number, number, number]` | `[0, 0.1, -2.2]` |
| `rotation` | `[number, number, number]` | none |
| `width` | `number` (world units) | `1.3` |
| `height` | `number` (world units) | `0.8` |
| `onReady` | `() => void` | none |
| `onError` | `(error: Error) => void` | none |

The web fork, which is also the type anchor, accepts only `bytes` and `position`.

### OrbitLabScene

Takes no props. One box orbits in front of the viewer; a tap or click cycles its material. A Signal Studio Rive panel floats above it. It is the initial scene of `SpatialViroExperience` on web and of the mobile immersive root (`apps/mobile/src/xr/OrbitImmersiveRoot.tsx`).

### Planned exports

`SpatialStandardLayout`, `SpatialGameLayout`, `GamePanel`, `UIButton`, `UICard`, `UITextField`, `UIMenu`, `UIDialog`, `RiveButton`, `RiveGameStage`, `RiveHUD`, `ViroGameStage`, `SpatialPanel`, `SpatialWorkspaceSlotNode` and `DetectionOverlay` are **planned**. No package exports them yet, so do not import them.

## API-design rules

- Use string literal unions and **discriminated unions** for resource state; no cluster of nullable fields.
- React props describe intent. Post-negotiation results report actual host/window placement.
- Names are semantic and platform-neutral. Prefer `widthDp`, `durationMs`, `distanceM` for numeric units.
- Events from a long-running session use a subscription returning an idempotent `remove()`; stop/destroy are explicit.
- A created `CameraSession`/`RiveSession` must be initialized on success or return a failure. Do not expose half-ready sessions.
- Unsupported requirements throw named `Error` instances or reject. Optional preferences may degrade only when that does not change the requested outcome.
- Public package root files only re-export; one concern per feature/type file; export JSDoc with lifecycle, defaults, platform semantics and examples.
- Nitro's public specs are the API; do not add silent JS coercion facades over public native HybridObjects.
- Publish integration fixtures proving examples work on web and native, including cleanup/error paths.

## Important state example

Camera Lab's state is one discriminated union (`LabState` in `packages/camera/lab-machine.ts`):

```typescript
export type LabState =
  | { status: 'closed' }
  | { status: 'requesting-permission' }
  | { status: 'permission-denied'; canAskAgain: boolean }
  | { status: 'camera-unavailable'; reason: CameraUnavailableReason; detail?: string }
  | { status: 'model-loading' }
  | { status: 'model-failed'; detail: string }
  | { status: 'scanning' }
  | { status: 'keyboard-found'; detection: KeyboardDetection; misses: number };
```

A `keyboard-found` state cannot exist without a detection. A `camera-unavailable` state never falls back to a simulated feed. The machine is pure, so `lab-machine.test.ts` runs it under `node --test`.

## Camera Lab

`CameraLab` from `@acme/camera` takes two props (`CameraLabProps`):

| Prop | Type | Notes |
| --- | --- | --- |
| `open` | `boolean` | The camera session exists only while this is true |
| `onClose` | `() => void` | Called on the Close button and Android Back. The parent sets `open` to false, which stops the stream and releases the detector |

The "Scan with Camera Lab" action on `/native` (`packages/app/screens/NativeScreen.tsx`) opens it. The open flag lives in `useCameraLabStore` (`packages/app/state.ts`).

```tsx
import { CameraLab } from '@acme/camera';

const cameraOpen = useCameraLabStore((s) => s.open);
const setCameraOpen = useCameraLabStore((s) => s.setOpen);

<ActionButton label="Scan with Camera Lab" onPress={() => setCameraOpen(true)} />
<CameraLab open={cameraOpen} onClose={() => setCameraOpen(false)} />
```

`CameraLab` is modal content, **not a route of its own**. The web build has no camera: `CameraLab.web.tsx` renders nothing, and `NativeScreen` hides the action on web.

## Rive event bridge

Typed Rive view-model properties or state-machine triggers dispatch actions into the app's small Zustand store. Never put full video frames, a GPU pointer, or a native renderer handle into a serializable global store. Keep game state and animation state logically separate. See [Rive](RIVE.md).

## Versioning and breakage policy

API additions require one success example, one unsupported requirement example, and one teardown example. Breaking exports require an adapter/migration, deprecation documentation, `changeset`/changelog and downstream integration check (Moyo, Harlem Might, NYC-Mon) before removal. Avoid drive-by public renames.

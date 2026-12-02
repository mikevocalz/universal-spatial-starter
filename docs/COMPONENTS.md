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

## Kit controls (`@acme/ui`)

UI pass W2 (decisions 1, 3 and 5). Every control below shares the tokens in `packages/ui/control-look.ts`: the control radius (`rounded-control`, 8px), the `focus` ring offset 2px from the page, one pressed state (the pressed tone on web, PressScale's spring on native), `border-strong` edges, `accent` for selection only, and the CTA colour for the one `solid` action per view. The neon corner cut and night well survive only as opt-ins for the labs routes. Stories for every look, size and state are in `packages/ui/<Component>.stories.tsx`; captures are in `docs/evidence/ui-pass/visual/w2-controls/`.

Heights, shared by Button, LinkButton, IconButton (as a square) and AuthProviderButton:

| Size | Height | Use |
| --- | --- | --- |
| `sm` | 36px (`min-h-9`) | Dense rows, toolbars, table actions |
| `md` | 44px (`min-h-11`) | Default; Apple's minimum target |
| `lg` | 48px (`min-h-12`) | Full-width form actions, sign-in; Android's 48 dp |

### Button

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | `string` | | The label |
| `variant` | `'solid' \| 'outline' \| 'ghost'` | `'solid'` | `solid` is the CTA colour: one per view. `outline` for secondary actions, `ghost` for tertiary ones in rows and toolbars |
| `size` | `'sm' \| 'md' \| 'lg'` | `'md'` | See heights |
| `destructive` | `boolean` | `false` | The `danger` colour on the chosen look |
| `disabled` | `boolean` | `false` | Unavailable face: no CTA fill, muted label, no press |
| `loading` | `boolean` | `false` | Keeps the look, adds a spinner in the label colour, blocks presses, sets `aria-busy` |
| `fullWidth` | `boolean` | `false` | Fills the row; the label wraps instead of clipping |
| `onPress`, `className`, `aria-label`, `accessibilityHint` | | | Layout classes (`flex-1`, `w-full`, `self-*`) reach the native outer pressable |
| `cut` | `true \| CutCorner` | off | Labs only. Unlocks `tone`, `preset`, `accent`, `glow` and `rounded` (default `true`), and draws the neon corner cut (`packages/ui/neon/CutButton.tsx`) |

States: rest, hover (pressed tone), pressed (pressed tone and a 0.98 scale), focus (`focus` ring), disabled, loading, destructive. Removed in W2: the variants `cornerCut`, `neon`, `primary`, `accent`, `danger`, `cta` (use `solid`, `destructive`, or `cut` in labs) and `corner` (pass the corner to `cut`).

```tsx
<Button title="Add to bag" onPress={add} />
<Button variant="outline" title="Save for later" onPress={save} />
<Button variant="ghost" destructive title="Remove" onPress={remove} />
```

### LinkButton

A real `<a href>` on web with Button's faces. `variant` adds `'link'`: inline ink text with a `border-strong` underline that darkens on hover, for "View bag" style exits and links in copy. Accent never marks a link. Props: `title`, `href`, `variant` (`'solid' | 'outline' | 'ghost' | 'link'`, default `'solid'`), `size`, `className`, `aria-label`, `testID`; labs `cut` with `tone` and `preset` (solid only). Removed: the `cta`, `primary`, `accent` and `danger` variant names.

For link text inside an existing `Pressable` or solito `Link`, use the exported class string `LINK_TEXT` from `@acme/ui/control-look`.

### IconButton

Button's looks, sizes, focus ring and pressed state on a square (36, 44, 48px). Props: `icon`, `aria-label` (required), `variant` (default `'solid'`; use `ghost` in nav bars and inside fields), `size`, `destructive`, `disabled`, `onPress`, `className`; labs `cut` with `tone`, `preset`, `rounded`. The root carries the label colour, so an icon without its own colour class takes it. Removed: `cornerCut`, `neon`, `primary` and `corner`.

### AuthProviderButton

Full-width provider action at Button's `lg` height with the control radius and focus ring. Apple draws the scheme's ink face (Apple's guidelines); Google, passkey and email draw the outline look on a raised face. Props unchanged: `provider`, `intent`, `loading`, `disabled`, `supported`, `icon`, `label`, `onPress`. Loading shows a spinner and sets `aria-busy`; disabled draws the unavailable face instead of fading to 50%.

### CopyButton

A ghost `sm` IconButton that copies `value` and reports through `notify`. Props: `value`, `label`, `className`. Removed: `tone` and `preset`.

### TextField and Textarea

The kit field by default: a raised face, a `border-strong` edge, the control radius, the label above in type-label `text`, `focus` edge on focus, `danger` edge and message on error, a sunken face with a `border` edge when disabled. TextField keeps `clearable`, `clearButton` and `onPaste` (the ⌘V hint is a kit chip). The neon night well is the labs opt-in: TextField `surface="well"` (or `variant="neon"`), Textarea `variant="neon"`; `tone`, `preset` and `rounded` (default `true`) apply to the well only. Changed in W2: TextField's default `surface` was `well` and is now `raised`.

### OptionPicker (new)

Single choice with every option on view: the radio group `docs/design/mobbin/returns.md` and `configurator.md` call for. Part of the Select family: options are `SelectOption` plus `description` and `detail`.

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `label` | `string` | | The question, rendered as the fieldset legend |
| `options` | `readonly PickerOption[]` | | `{ value, label?, disabled?, preview?, description?, detail? }` |
| `value` | `string` | | The chosen value; none chosen leaves every option at rest |
| `onValueChange` | `(value: string) => void` | | |
| `layout` | `'list' \| 'cards'` | `'list'` | Full-width rows (return reasons) or a wrapping grid of cards with a preview (finishes) |
| `hint`, `error`, `disabled`, `className` | | | Error paints every edge `danger` and announces the message |

Semantics: one `radiogroup` inside a `Fieldset` with a `Legend`. On web only the chosen option is a Tab stop; arrows move and choose, wrapping and skipping disabled options; Home and End jump (`radio-group.ts`, shared with SegmentedControl). The chosen option takes the accent edge and a check.

```tsx
<OptionPicker label="Why are you returning it?" options={REASONS} value={reason} onValueChange={setReason} />
<OptionPicker label="Finish" layout="cards" options={FINISHES} value={finish} onValueChange={setFinish} />
```

### Select, PlainSelect, SemanticSelect, VisualSelect

`Select` renders the kit field (raised face, `border-strong` edge, control radius, lucide chevron) by default. On web the browser's `<select>` stays underneath; where `appearance: base-select` ships, its picker is a raised panel at the control radius with `rounded-sm` rows and the chosen row in `accent`/`on-accent`. `variant="neon"` draws the labs well; `tone`, `preset` and `rounded` (default `true`) apply to it only. `skin="semantic"` and options with a `preview` route to SemanticSelect and VisualSelect, which now share the control radius through `select-semantic.ts`. No prop was removed.

### SearchBar

The kit field with a lucide Search glyph inside the leading edge and a 44px clear button (control radius, `focus` ring) inside the trailing edge. The input is `type="search"` on web, so it is announced as a searchbox (the `html` Input now maps `role="searchbox"` to it). `variant="neon"` keeps the labs tone tile; the round magnifier drawn from `rounded-full` views is gone. Added: `variant`. `rounded` now defaults to `true` and applies to the labs look only.

### Checkbox, Switch, Slider, SegmentedControl

- Checkbox (web and kit-drawn native targets): a 24px `rounded-sm` box with a `border-strong` edge in a 44px row; checked and mixed fill with `accent` and an `on-accent` mark; error adds a `danger` edge and an alert message. iOS and Android keep the SwiftUI toggle and the Material checkbox.
- Switch (web and kit-drawn native targets): the whole row is one `switch` with a 44px target; the track is the only round shape (`rounded-full`, allowed by the radius gate), `accent` when on, `surface-sunken` under a `border-strong` edge when off; the thumb slides on a Kinetrell transition. iOS and Android keep the platform switch.
- Slider (web): a `rounded-sm` sunken track filled to the value in `accent`, an `accent` thumb with a `focus` ring. Native forks keep the platform slider; only the label changed.
- SegmentedControl (web): a sunken track at the control radius with `p-1`, segments at `rounded-sm` (the outer radius minus the padding), the chosen segment raised with an `accent` edge. Keyboard model unchanged (`radio-group.ts`).

Each takes `variant="neon"` for the labs look; `tone`, `preset` and `rounded` apply only there. Added: `variant` on Slider and SegmentedControl.

### FormField and FieldGroup

FormField: the kit label, hint and message from `FIELD_FACE` (label muted when disabled); `variant="neon"` for the labs nameplate. FieldGroup.Section: a raised surface at `rounded-lg` (the surface radius) with a `border` edge and a `border-b` header; `variant="neon"` for the night panel. Added: `variant` on both.

### CalendarMonthGrid, YearGrid, CalendarDatePicker

Day and year cells take the control radius and the `focus` ring, with a 1px edge in every state so nothing shifts. Selected is `accent` with `on-accent` text (was `bg-primary`); today is a `border-strong` ring and carries `aria-current="date"`; the selected day is a toggle button with `aria-pressed` on web. CalendarDatePicker is unchanged: the web picker is a native date input styled by `html/host.css`, and the native forks stay native.

### Badge, FilterBar chips, Menu items

- Badge: softly rounded, never a pill. md uses the control radius; xs and sm (20 and 24px tall) use `rounded-sm`, because 8px on a 20px chip reads as a pill. Tones: neutral, primary, success, info, danger and inverse; `accent` draws an outline chip, because accent marks selection. `variant="neon"` keeps the labs sports chip. Removed: `shape` and `rounded`.
- FilterBar: chips use `CHIP_FACE` (control radius, `border` edge on a raised face); the remove button is `rounded-xs` inside the chip. "Add filter" and "Clear all" are text actions with the link look. Removed: `surface`, `tone` and `preset` on FilterBar and FilterChip.
- Menu (web): a raised panel at `rounded-lg` with `p-1`, items at `rounded-sm` that sink on hover and focus, labels in `text`, destructive items in `danger`. Behaviour and roles unchanged; Android and iOS stay native. Removed: `tone` and `preset`.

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

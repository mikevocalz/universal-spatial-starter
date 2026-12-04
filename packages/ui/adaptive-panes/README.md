# SplitView / AdaptivePanes

The adaptive list-detail layout: up to three tiled panes (two columns plus the
detail) and an inspector drawer, laid out by window width class and, on a
foldable, by the hinge. `SplitView` and `AdaptivePanes` are the same component.

Ported from MoyoLearn's `packages/ui/adaptive-panes` (branch `dev`, through
`ab3307fc`, which already contains the trifold work from
`feat/android-foldable-windowmanager-v2`), rewired to `@acme/ui` and to the
dependencies this package declares.

```tsx
import { SplitView } from '@acme/ui/adaptive-panes';

<SplitView topColumnForCollapsing="primary" showInspector={selected != null} detail={<Detail />}>
  <SplitView.Column>{/* sidebar */}</SplitView.Column>
  <SplitView.Column>{/* list */}</SplitView.Column>
  <SplitView.Inspector>{/* inspector */}</SplitView.Inspector>
</SplitView>
```

## Platforms

| Platform | Renderer | Where it runs today |
|---|---|---|
| Android | this package | no app screen mounts it yet |
| Web | this package | Storybook (`packages/ui/SplitView.stories.tsx`) |
| iOS | expo-router's native `SplitView` (UISplitViewController), by design | no app screen mounts it yet |

No app screen mounts the host today. The app's adaptive chrome is the shell in
`packages/app/screens/shell/` (`NativeShell.tsx`, `WebShell.tsx`), and the
Native lab draws its own list and detail split with `resolveWorkspaceLayout`
(`packages/app/screens/workspace-layout.ts`). The earlier
`apps/mobile/src/navigation/split-view` bindings were removed.

The props mirror expo-router's `SplitView` names, so one call site compiles
against both (`types.ts`). When an app binds iOS to expo-router's component, it should re-export
it untouched: expo-router keeps a column only when
`child.type === SplitViewColumn`, and any wrapper would fail that check.

`@acme/ui` does not depend on expo-router, MMKV, Gesture Handler or Worklets.
An app supplies the router-bound pieces as props or configuration:

| Seam | Kit default | What an app passes |
|---|---|---|
| `detail` | empty | the router's `<Slot />` |
| `canGoBack` | `() => false` | `router.canGoBack` |
| pane override storage | in memory (native), `localStorage` (web) | persistent storage through `configurePaneOverrideStorage` |
| `paneControls` | `true` | `false` when the screen mounts its own toggles |

## Breakpoints

Android's five window width classes, in dp. `useWindowDimensions()` already
reports dp on Android and points on iOS, so nothing here converts with
`PixelRatio`.

| Class | Min width |
|---|---|
| `compact` | 0 |
| `medium` | 600 |
| `expanded` | 840 |
| `large` | 1200 |
| `extraLarge` | 1600 |

The numbers live in `constants.ts` until `@acme/theme` carries them (see
Token debt). `../size-class.constants.ts` keeps a separate binary
`compact|regular` split at 768 dp for one-column vs two-column composition
inside a screen. The two answer different questions; do not merge them.

Before this port the source app had four bands and called everything from 1200 up
`extraLarge`. The policy for that range is unchanged (`large` and `extraLarge`
share one row in each table below); only the name at 1200–1599 moved.

## Visibility policy

`columnCount` is the number of `SplitView.Column` children.

**Two-pane shape (1 column + detail)**

| Size class | primary | inspector | detail |
|---|---|---|---|
| extraLarge, large, expanded | full | yes | flex |
| medium | narrow rail | no | flex |
| compact | one pane at a time | no | one pane at a time |

**Three-pane shape (2 columns + detail)**

| Size class | primary | supplementary | inspector | detail |
|---|---|---|---|---|
| extraLarge, large | full | yes | yes | flex |
| expanded | narrow rail | yes | no | flex |
| medium | hidden | yes | no | flex |
| compact | one pane at a time | one pane at a time | no | one pane at a time |

Collapse follows the width class, never the device type: a folded foldable is a
phone, and a resized window is whatever width it is now.

The host keeps ONE tree at every width. Crossing a breakpoint only changes which
panes are open and how wide, so scroll position, drafts and selection survive a
fold, a rotation or a multi-window resize. A closed pane stays mounted and is
frozen (`pane-freeze.tsx`, inlined from react-freeze). Freezing stops renders,
not effects: content with its own render loop reads `usePaneOpen()` and stops
itself while its pane is shut.

Diagnostics: more than two `SplitView.Column` children throws, foreign children
warn, and zero children warn and render the detail alone.

`show(column)` on the host ref swaps the visible pane while collapsed. Expanded,
it changes nothing on screen but records the column, so the next collapse lands
there.

## Foldables

Width class decides WHICH panes may be visible. Fold geometry decides WHERE a
pane boundary lands.

### Where the geometry comes from

`useReservedRegions()` (`../reserved-regions.*`) returns window-relative regions
in dp:

- **Android**: the `ReservedRegions` Expo Modules 2 module in
  `apps/mobile/modules/reserved-regions`, which collects Jetpack WindowManager's
  `WindowInfoTracker.windowLayoutInfo(activity)` and reports every
  `FoldingFeature` as a `division` region with its `orientation`
  (`vertical`/`horizontal`), `state` (`flat`/`halfOpened`), `occlusionType`
  (`none`/`full`) and `isSeparating`.
- **iOS 27.1+**: UIKit `UIView.reservedRegions(kind:)` division and occlusion
  regions from the same module (iPhone Duo). UIKit has no change event, so the
  hook re-queries when the window size changes.
- **Web**: none, unless a `ReservedRegionsOverride` simulates some.

The hinge rectangle in window coordinates is the one input JS cannot derive
from width alone. WindowManager exposes no continuous hinge angle, so the type
has no angle field and nothing should synthesize one.

### What the panes do with it

`fold-layout.ts` is pure and `node --test`ed (`fold-layout.test.ts`).

1. **Snap to the hinge.** For a separating vertical fold, the pane boundary
   lands on the hinge. The planner first keeps primary + supplementary on the
   leading region with the detail on the trailing one; if both do not fit, it
   puts primary alone on the leading region. A fully occluding hinge (Surface
   Duo style) gets a spacer of its own width so no pane draws under it.
2. **Never straddle, never hide.** If no arrangement fits, the width-class
   layout stands. The fold layer never changes the visibility policy or picks
   which product pane to drop.
3. **Trifold.** With two or more separating vertical hinges and three panes,
   `resolveVerticalMultiFoldPanePlan` picks the hinge pair that puts primary,
   supplementary and detail one per physical panel. Every `FoldingFeature` is
   kept, never only the first.
4. **Postures.** `halfOpened` + horizontal is `tabletop`; `halfOpened` +
   vertical is `book`. The panes do not turn tabletop into a top/bottom split by
   themselves, because which content belongs above the crease is a decision
   for each screen. Tabletop keeps the physical right navigation rail.
5. **Inspector.** It stays an overlay from the logical trailing edge (right in
   LTR, left in RTL), matching expo-router's `SplitView.Inspector`. On a
   separating vertical fold its width is capped to the trailing physical panel,
   so it cannot cover a hinge.

Coordinates: the native rectangles are window-relative, and a pane row can sit
beside a rail or inside an offset container. The host measures its row with
`measureInWindow` and converts every fold to row-local x. Until the origin is
known, no fold applies. Folds wholly outside the row are ignored
(`foldLayoutsIntersectingRow`).

### Native module lifecycle

The Flow is collected only while a JS listener exists (the Modules 2 event's
`onStartObserving` / `onStopObserving`), is cancelled on host pause and
destroy, and is re-bound to the new Activity when `query()` runs after a
configuration change. A missed cancel would leak the Activity, so this is the
part to check on a device.

## Navigation rail

`resolveAdaptiveNavigationPlacement` (`../adaptive-navigation.ts`, tested) and
the live hook `useAdaptiveNavigationPlacement()` decide where primary navigation
goes:

- Ordinary native phones use bottom tabs, including landscape.
- Every native foldable (including the closed cover and tabletop) and tablet uses a physical RIGHT rail, including RTL. Spatial headsets use a compact physical LEFT tab rail with direct selection of the same primary tabs. A separate Menu control opens Expo Router's drawer for secondary destinations only. Window width must not reclassify known hardware as a phone.
- The Android module exposes stable hinge/supported-posture capability; iOS includes inactive division regions. Once a fold is observed the hook retains that device identity.
- Duo's right hardware column supplies the rail width. Consume that inset once, and vertically center the navigation group.
- On app-owned foldable and tablet rails Menu sits at the foot, below the scrolling destinations. Ordinary phones retain their header menu. Headsets have no duplicate header menu or bottom tabs. The planned system-owned iPhone Duo transition is not enabled; see [ADR 0018](../../../docs/adr/0018-atelier-native-spatial-navigation.md).
- Web follows window width, since a browser reports no device family. Below the expanded class (840 px, the theme's `expanded` breakpoint) it shows bottom tabs and a header menu button; from there, a right rail with the menu button at its foot. Browser window segments do not activate the native rail policy.
- The shell lives in `packages/app/screens/shell/`: `WebShell.tsx` draws the web header, tabs, rail and drawer, and `NativeShell.tsx` places the hardware rail or compact spatial tab rail beside the stack; Expo Router owns the drawer. Both read `packages/app/navigation/shell-model.ts`.
- The starter's Native Workspace measures its available content: 40/60 columns at 600dp and above, a 30% right inspector overlay, one full-width pane below that. Inspector visibility never changes column geometry. This is a screen recipe, not a forced policy for every adaptive-pane consumer.

### Spatial context workspace

For the headset shell only, use detached left tab rail + primary workspace + on-demand right context panel with 12pt/dp gaps. The panel has an explicit Close control, is measured within the actual content row and defaults closed. The shell's primary frame uses the same dimensions as the two Expo headset plugins; a panel never changes its aspect ratio. This tiled shell layout does not change AdaptivePanes' trailing overlay behavior on phones/tablets/foldables. See the product configuration vertical slice and acceptance gates in `docs/ATELIER_ADMIN_WORKSPACE.md`.

## Back behaviour (Android)

Order, highest first (`resolveSearchBack` in `pane-search.ts`):

1. Focused search with a query → clear the query.
2. Focused search, empty → blur.
3. Detail pane showing and `canGoBack()` true → defer to the navigator.
4. Collapsed and not on the leading column → step back one column.
5. Otherwise → fall through to the system.

`BackHandler` walks subscriptions last-registered-first. expo-router's
container mounts above the split view, subscribes earlier and so runs after this
handler; returning `false` hands the press to it. The hook never calls
`router.back()` itself, which would double-pop. It relies on the legacy
`hardwareBackPress` event; opting in to `enableOnBackInvokedCallback` would
require moving it to `onBackInvokedCallback`.

## Pane overrides

`resolvePaneVisibility` in `pane-overrides.ts`:

1. `paneVisibility(sizeClass, columnCount)` is the default.
2. An override for THIS size class replaces it; overrides for other classes are
   ignored, so hiding the list on a tablet does not hide it on a phone.
3. An override can always hide a pane but can only show one the class can fit.
   The detail pane can be hidden only while another pane is still on screen.
4. Storage is synchronous so the first frame is already right. A malformed blob
   is dropped.

## Platform forks

| File | native | web |
|---|---|---|
| `use-split-view-back` | Android `hardwareBackPress` | no-op |
| `pane-overrides.store` | in memory until configured | `localStorage` |
| `PaneDivider` | `PanResponder` drag + keyboard | keyboard / press only |
| `use-sticky-header` / `PaneListHeader` | Kinetrell auto-hide (UI thread) | static header |
| `../reserved-regions` | native module | empty, or the override |

Each fork has a same-extension anchor (`.ts` beside `.ts` forks, `.tsx` beside
`.tsx`). Metro resolves `.ts` before `.native.tsx`, so a mismatched anchor would
win on native. Import the anchors extensionless (`./pane-overrides.store`, not
`./pane-overrides.store.ts`), or Metro loads the web fork on device.

Swipe-to-reveal rows are not part of this package: they need Gesture Handler
and Worklets, which `@acme/ui` does not declare.

## Animation

Every pane motion is a Kinetrell transition defined in
`../motion-recipes/kit-grammar.ts` (`paneWidthTransition`,
`disclosureRotateTransition`, `inspectorTransition`) and played through
`../motion-recipes/kinetic`: on the UI thread on native, on GSAP's ticker on
web. `CollapsiblePane` animates width and nothing else on its node: neighbours
have to reflow, which a `translateX` slide would not do. The content holds its
last width on an inner view, so text does not re-wrap and a canvas is not
resized while the clip moves. The pane header's hide-on-scroll is
`stickyHeaderMotion`, scrubbed by Kinetrell's `useScrollRetract`.

## Storybook

`packages/ui/SplitView.stories.tsx` (`Layout/SplitView`) renders the real host:

- Width classes: `Compact` (412), `Medium` (700), `Expanded` (1000), `Large`
  (1366), `ExtraLarge` (1920), pinned through the viewport global.
- Fold postures: `BookPosture` (840, crease at 420), `DualScreenHinge` (1114,
  34 dp occluding hinge at 540), `Tabletop` (840, horizontal crease),
  `Trifold` and `TrifoldInspector` (1290, creases at 430 and 860).

Folds are simulated with `ReservedRegionsOverride`, which feeds regions to the
same `useReservedRegions` the native module feeds, so the shipped planner runs.
A stripe marks each simulated hinge.

## Tokens

Both former constants are theme tokens in `packages/theme/tokens.ts`:

- `widthClassMinDp` (`compact` 0, `medium` 600, `expanded` 840, `large` 1200,
  `extraLarge` 1600): `WINDOW_SIZE_CLASS_MIN_WIDTH_DP` reads it.
- `navChrome.railExpanded` (240px; Material allows 220–360 dp): the expanded
  rail width. `packages/app/navigation/NativeNavigation.ios.tsx` and
  `NativeNavigation.android.tsx` draw it when the rail is expanded.

## Testing

```
pnpm --filter @acme/ui test       # policy, folds, trifold, overrides, back, search, navigation placement
pnpm --filter storybook test      # story render tests (Vitest browser)
```

Device behaviour (hinge snapping on a real foldable, the Flow lifecycle, the
divider drag, iOS 27.1 reserved regions) is not covered by these. Use an Android
Studio foldable emulator with posture controls, or hardware.

## Prior art

- MoyoLearn `packages/ui/adaptive-panes`, `packages/ui/adaptive-navigation.ts`,
  `apps/mobile/modules/reserved-regions` (commits `fa3657cc`, `ab3307fc`, and the
  `feat/android-foldable-windowmanager-v2` series `121f9041`, `9a9dcea7`,
  `9e6b187a`).
- Jetpack WindowManager `FoldingFeature`:
  https://developer.android.com/reference/androidx/window/layout/FoldingFeature
- Material 3 window size classes:
  https://developer.android.com/develop/ui/compose/layouts/adaptive/use-window-size-classes
- react-freeze (MIT, inlined): https://github.com/software-mansion/react-freeze
- [`craftzdog/inkdrop-ui-mockup-react-native`](https://github.com/craftzdog/inkdrop-ui-mockup-react-native)
  (Apache-2.0): collapse choreography, auto-hiding header, search-focus
  gesture gating, swipe-to-reveal rows. Reimplemented, not copied.

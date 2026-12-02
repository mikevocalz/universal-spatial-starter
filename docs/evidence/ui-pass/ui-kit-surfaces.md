# ui-kit-surfaces (W2, kit surfaces): handoff

Branch `feat/ui-pass-w2-surfaces`, rebased on `origin/main` at `e71842a` (art motif, #119), after controls `72159e9` (#118), W0 `a34eb03` and W1 `d4d679a`.

## Brief

Spec decisions 1 and 3 for the surface components (`.claude/agents/ui-kit-surfaces.md`, the orchestrator's W2 brief):

1. `Image` defaults to `framed = false` with the media radius and overflow hidden; the keyline-and-plate frame stays by prop. `rounded` defaults to `true` wherever it exists. Cards, the DataTable shell and Toast take lg; Dialog, Modal, BottomSheet top corners, Lightbox, bento tiles and hero media take lg; Avatar, loaders and progress take full. Nested corners: inner radius = outer radius minus padding. Type the API change first and update every call site.
2. A `StatusDot` component and the status dots moved onto it; `StatCard` in the package export map.
3. Confirm `neon/`, `cursors/`, `future/`, `gpu/` are imported by no ATELIER route. Round the 3D canvas container without touching renderer code.
4. The two inline `borderRadius` in the payment appearance code, and the surface share of the radius baseline, fixed; baselines only shrink.
5. Stories for every variant and state, light and dark; `docs/COMPONENTS.md` entries; browser captures into `docs/evidence/ui-pass/visual/w2-surfaces/`, every PNG looked at.
6. Gates, plus `verify:radius` and `verify:colour` (ratchet, not `--strict`).
7. Added by the orchestrator after W0 merged: make the Storybook Theme toolbar render dark, and remove `apps/storybook/.storybook/preview-head.html`.
8. Added after #118: clear the remaining kit radius findings so `--strict` fails only on labs or other lanes' files. Added after #119: kit slots for the Plainsawn motif (scheme-picked image source for Image and EmptyState, a section divider, an art slot on a kit Studio+ card if one exists), stories light and dark, nothing wired on routes.

## Sources read (file + symbol)

- `docs/spec/prompts/ATELIER_UI_CONSISTENCY.md` (and `~/Downloads/ATELIER_UI_CONSISTENCY_PROMPT.md`): F1-F8, decisions 1-9, GATES, THE CHECKLIST.
- `docs/evidence/ui-pass/ui-tokens.md` (W1): radius diff, `radiusRoles`, the 51-entry radius baseline and its W2 list.
- `packages/theme/tokens.ts`: `radius`, `radiusRoles`, `RADIUS_CEILING_REM`; `theme.css` `@theme` `--radius-*`, `:root`, `[data-theme]`, `.scheme-dark`, the vaul / @expo/ui sheet rules.
- `tooling/verify-radius.mjs` (`roundFiles`, rules), `tooling/verify-colour.mjs`, `tooling/gate-baseline.mjs`, `tooling/ui-sweep-storybook.mjs`.
- `packages/ui`: `Image.tsx` `frame`, `Photo.tsx`, `Card.tsx` `PageCard`/`NeonCard`, `EditorialCard.tsx`, `dialog-card.tsx` `facade`/`DialogSurface`, `Dialog.tsx`, `Dialog.web.tsx`, `Dialog.ios.tsx`, `Dialog.android.tsx`, `Modal.tsx`, `ResponsiveDialog.tsx`, `ConfirmDestructive.tsx`, `BottomSheet.tsx` `sheet`/`SheetSurface`, `Lightbox.tsx` `box`, `Menu.web.tsx` `menu`, `Tooltip.web.tsx`, `html/host.css` `.acme-tooltip`/`.acme-dt-*`, `Toast.tsx`, `ToastCard.tsx` `neonCard`, `Banner.tsx`, `data-table-core.tsx` `DataTableCore`/`classFor`, `DataTable.host.tsx`, `List.web.tsx`, `VirtualList.tsx`, `KeyValueList.tsx`, `Pagination.tsx`, `EmptyState.tsx`, `ErrorMessage.tsx`, `LoadingSkeleton.tsx`, `TabBar.web.tsx`, `TabBar.native.tsx`, `TabBarAccessory.tsx`, `Toolbar.tsx`, `Avatar.{web,native,shared,types}.tsx`, `Collapsible.web.tsx`, `Checklist.tsx`, `DropZone.styles.ts`, `NotificationPreview.tsx`, `StatusRow.tsx`, `Timestamp.tsx`, `MaskedValue.tsx`, `surface-look.ts`, `neon/corner-cut.ts` `ROUND_RADIUS`, `neon/CornerCutFrame.{web,native}.tsx`, `cards/{NeonCheckbox,NeonSwitch,CardSlider.web,neon-field}.ts(x)`, `cards/slider-items/CardSliderImageItem.tsx`, `charts/{StatCard,NeonLineChart,NeonBarChart,NeonDonutChart,StoryPanel}.tsx`, `progress/*`, `bento/BentoGrid.tsx` `ModuleCard`, `layout/Container.tsx`, `adaptive-panes/{PaneToggle,SidebarSection}.tsx`, `elements/Timeline.tsx`, `three/ThreeCanvas.tsx` (read only), `index.ts`, `package.json` exports.
- Installed source checked before use: `@shopify/react-native-skia` `PathBuilder.d.ts` `addOval(oval: SkRect)`; `@expo/ui` `BottomSheet` props (`isPresented`, `onDismiss`, `snapPoints`, unchanged); `tailwind-variants` merge of `className` (already relied on across the kit).
- Call sites: `packages/app/screens/roots/InboxScreen.tsx` `ConversationRow`, `packages/app/configurator/ConfiguratorScreen.tsx`, `ConfiguratorCanvas.{web,native}.tsx`, `packages/app/content/ModelStage.tsx`, `packages/spatial/ProductModelStage.{web,native}.tsx`, `packages/app/screens/ImmersiveScreen.tsx` `stage`, `packages/commerce/payment/{appearance.ts,StripePayment.native.tsx}`, `apps/web/app/(shell)/account/square/SquareSettings.tsx`, `packages/payload/src/admin/{SemanticCollectionList,OverviewTables,HealthTable}.tsx`, every `<Photo` in `packages/app` (38).
- Storybook: `apps/storybook/.storybook/{main.ts,preview.ts,preview-head.html,vitest.setup.ts}`, `apps/storybook/globals.css`, `vitest.config.ts`.

## Skills ledger

| Skill | Loaded from | Applied to | Artifact |
|---|---|---|---|
| no-ai-slop | Skill tool, `~/.claude/skills/no-ai-slop` | Every comment, doc row, story string, commit message and the PR body | this file, `COMPONENTS.md` "Surface components", DECISIONS rows |
| atelier-designer-pro | Skill tool, `~/.claude/skills/atelier-designer-pro` (private, not copied) | One radius language; stories use the catalog shoot (4:5 packshot, 3:2 lifestyle, 16:9 hero) instead of remote placeholders | stories, `visual/w2-surfaces/` |
| product-decisions | Skill tool, `~/.claude/skills/product-decisions` | Ten choices | `DECISIONS.md`, lane ui-kit-surfaces |
| design:design-system | Skill tool, knowledge-work-plugins design 1.2.0 | Corner audit against `radiusRoles`; component docs in the skill's Document shape | `COMPONENTS.md` |
| design:accessibility-review | Skill tool, knowledge-work-plugins design 1.2.0 | WCAG 1.4.1 on StatusDot, 4.1.2 on SceneFrame, focus and Escape kept on Dialog, Lightbox, Tooltip | `StatusDot.tsx`, `layout/SceneFrame.tsx` |
| frontend-design:frontend-design | Skill tool, claude-plugins-official frontend-design 1.1.1 | Refused one radius on everything: media, surface and control roles, concentric inner corners | `surface-look.ts` `nestedRadius` |
| impeccable | Skill tool, `~/.claude/skills/impeccable`; `reference/craft-floor.md` read before the first UI edit; launcher not run (no PRODUCT.md, refinement of existing components) | No equal radii stacked; depth plates stay offset siblings | components in this PR |
| ecc:react-review | Skill tool, ecc 2.2.3 | Hook and prop review of the changed components; stories moved off bare `useState` | components and stories |
| react-native-best-practices | Skill tool, `~/.claude/skills/react-native-best-practices` | Native paths: Skia `addOval`, native `CornerCutFrame` face clipping | `Avatar.native.tsx`, `neon/CornerCutFrame.native.tsx` |
| expo:expo-ui | Skill tool, expo plugin 1.13.9 | BottomSheet stays on `@expo/ui`; only the surface inside it changed | `BottomSheet.tsx` |
| threejs-fundamentals, threejs-interaction | Skill tool, `~/.claude/skills/threejs-*` | Loaded before the 3D containers; no renderer, camera or pointer code changed | `layout/SceneFrame.tsx` |
| Meng To no-ai-design-slop | `skills/mengto/ui/no-ai-design-slop/SKILL.md` | Passive gate on every UI edit | this PR |
| Meng To image-first-grid-layout | `skills/mengto/web-design/image-first-grid-layout/SKILL.md` | Read; page layout is W3. Kit side: Photo and Image clip to one media radius | none |
| Meng To beautiful-shadows | `skills/mengto/web-design/beautiful-shadows/SKILL.md` | Not applied: literal `rgba()` fails the colour gate; handed to the tokens lane | DECISIONS row |

The same rows are in `docs/evidence/ui-pass/SKILLS.md`.

## Changes

### Radius API (decisions 1 and 3)

| Component | Before | After |
|---|---|---|
| `Image` | `framed = true`, `rounded = false` | `framed = false`, `rounded = true` → `rounded-media overflow-hidden`; the framed plate and face are both `rounded-media` |
| `Photo` | square | new `rounded` prop, default `true` → `rounded-media` through `tv`, so a caller's own `rounded-*` (the round swatch in `storefront/parts.tsx`) still wins |
| `Card` | `rounded = false` (cut / square) | `rounded = true`: `surface="page"` is `rounded-media`; the cornerCut variant passes `radius` to `CornerCutFrame`; icon tile `nestedRadius(10, 16)` |
| `EditorialCard` | square | new `rounded` prop, default `true`, card clips its media |
| `StatCard` | `rounded = false` | `rounded = true`; the cornice bracket draws only when `false` |
| `DataTable` | `rounded = false` | `rounded = true` (`rounded-media`); night cornice brackets only when `false`; pager buttons `rounded-control`; skeleton bars `rounded-sm`; host CSS reads `--radius-media` / `--radius-control` / `--radius-sm` |
| `Avatar` | cut tile, `rounded-soft` opt-in | circle by default (`rounded-full`; Skia `addOval` on native); `rounded={false}` is the cut or bracket tile |
| Dialog surface (`dialog-card.tsx`) | square facade, cornice overhanging; body copy in light tokens on the night face | new `rounded` prop, default `true`: card, cornice top and face bottom at `rounded-surface`, windows `rounded-xs`, sign `rounded-sm`, close `rounded-control`. The face is scoped night (`NIGHT_SCHEME` and `NightScope`), so ConfirmDestructive's consequences and field labels are legible on a light page |
| `BottomSheet` / `SheetSurface` | square, and on web inset 16px inside the panel | inline: top corners `rounded-surface`; in a sheet: `contentPadding={0}` and the panel owns the corner (`inSheet`); close `rounded-control`, handle `rounded-xs` |
| `Lightbox` | square tiles, photo full screen | tiles `rounded-control`, pips `rounded-xs`; photo in a `rounded-surface` stage panel inset from the chrome |
| `ToastCard` | square | cornice and face close into one `rounded-media` card; tile, action and close `rounded-control` |
| `Banner` | square | `rounded-media` |
| `List` (web) | square | face and plate `rounded-media` |
| `EmptyState` | square tile | tile and plate `rounded-control`, street `rounded-xs` |
| `ErrorMessage` | square apple block | leads with a danger `StatusDot` |
| `LoadingSkeleton` | square | line `rounded-sm`, card and custom `rounded-media`, avatar `rounded-full` |
| `TabBar` (web) | `rounded-none` tabs, cut centre tile | tabs, chip and plate `rounded-control`; centre tile `CornerCutFrame` at the control radius |
| `Collapsible` (web), `Checklist`, `DropZone`, `NotificationPreview`, `StatusRow`, `adaptive-panes/{PaneToggle,SidebarSection}`, `cards/CardSlider.web`, `bento/BentoGrid` | square / `rounded-none` / `rounded-soft` | role classes: control, media or surface |
| `cards/NeonCheckbox`, `cards/NeonSwitch` | `rounded = false`, `rounded-[4px]` | `rounded = true`: `rounded-sm` box and plate, `rounded-control` track, `rounded-sm` thumb |
| `cards/NotchFrame`, `cards/BeamFrame` | square only | new `radius` prop (web: border-radius under the clip; native: polygon ∩ rounded rect through `Skia.Path.MakeFromOp`, rounded rects for the beam); `Card` notch and beam variants and `CardSliderImageItem` (new `rounded`, default `true`) pass the media radius |
| `cards/CardSlider` controls | square track, dots, corner accents | track and dots `rounded-xs`, corner accents `rounded-*-media` |
| `cards/neon-field.ts` | `rounded-none` field and paste chip | `rounded-control` field, `rounded-sm` chip |
| `audio/PlayerShell` | square shell, cut tile | shell `rounded-media`, tile `CornerCutFrame` at the control radius |
| `elements/Timeline`, `motion-recipes/BagTravel` | `rounded-none` square and diamond stations; `rounded-full` circle and dot | square and diamond `rounded-sm`; circle and the flying bag dot take `STATUS_DOT_SHAPE` from `StatusDot.tsx` |
| charts | square tips, markers, panel | tooltips `rounded-control`, line markers `rounded-sm`, `StoryPanel` `rounded-media` |
| `ProgressBar` | square street | `rounded-full` (progress is allowed full) |
| `neon/CornerCutFrame` (web and native) | rounded face did not clip children | a rounded face clips its children to the inner radius, so StatCard's band and Card content stay inside the corner |

Fixes found by reading the captures (not radius, but on these surfaces):

- `DataTable`: the header row had no `flex-row`, and react-native-web lays a View out as a column, so the header cells stacked one per line above the body (the W0 capture shows the same). `headRow` is now `flex-row`.
- `Timeline` stepped platforms and `PlayerShell` are night faces that read light tokens on a light page; both now carry `NIGHT_SCHEME` and `NightScope`, as `Card` does. Timeline platforms also take `rounded-media`; `VoiceRecorder` web and native panels take `rounded-media`.
- `BottomSheet` on the night facade sets `containerColor` to `palette.ink[900]`, so the @expo/ui handle strip is part of the sheet instead of a white band above it.

`surface-look.ts` gains `RADIUS_STEPS` and `nestedRadius(outer, gap)` with tests, one checking the steps against `tokens.ts`.

### New components

- `StatusDot` (`packages/ui/StatusDot.tsx`, `@acme/ui` and `@acme/ui/StatusDot`): tones `ink`, `neutral`, `accent`, `cta`, `info`, `success`, `danger`; sizes `sm`, `md`, `lg`; `label` makes it a named image, otherwise it is hidden. Status dots moved onto it: `ErrorMessage`, the inbox unread mark (`bg-cta` → `tone="ink"`, DECISIONS row).
- `SceneFrame` (`packages/ui/layout/SceneFrame.tsx`): the 3D stage box, `rounded-surface` with a clip, fill and aspect. Replaces the square boxes in `ConfiguratorScreen`, `ModelStage` (Suspense fallback), `ProductModelStage.web.tsx`, `ProductModelStage.native.tsx` and the `ImmersiveScreen` orbit stage. No renderer file changed: `ThreeCanvas`, the Viro navigator and `SkiaWasmCanvas` sit inside it untouched.

### ATELIER face by default (orchestrator review of #120)

The kit surfaces drew the neon palette by default. `DataTable` was the case the orchestrator found (`defaultVariants: { surface: 'night', tone: 'orange' }`). Every surface now defaults to the W1 semantic roles, and the neon look is opt-in for labs:

| Component | Default now | Labs opt-in |
|---|---|---|
| `DataTable` | `surface="page"`, new tone `ink`: `surface-sunken` header band over a `structure` rule, `structure` cell rules, sort glyph `text-muted` and the active column in `text`, `accent` only on the selected row | `surface="night"`, `color` or `preset` |
| `Card` | `surface="page"`, raised panel with a `border` edge | `surface="night"` with `variant`, `preset`/`tone` |
| `EditorialCard`, `StatCard` | page face (StatCard: no tone band or glow, sparkline in `structure`) | `surface="night"` |
| Dialog family (`DialogCard`, `Dialog`, `ResponsiveDialog`, `ConfirmDestructive`) | a raised `rounded-surface` panel with `structure` dividers | `variant="neon"` (the facade); `notify.modal` defaults to the page face |
| `BottomSheet` / `SheetSurface` | `scheme="system"` raised panel | `scheme="night"` (`NativeScreen.tsx:117`, `/native`, passes it) |
| `Toast` / `ToastCard` | raised card, status in the icon colour | `appearance="neon"` |
| `Lightbox` | chrome on semantic tokens over the dark scrim, current pip `accent` | `preset`/`tone` |
| `Banner` | already semantic; edge now 1px `border` | none |
| `EmptyState`, `LoadingSkeleton`, `List`, `Collapsible`, `DropZone`, `TabBar`, `TabBarAccessory`, `Toolbar`, `Timeline`, `PlayerShell`, `VoiceRecorder` | raised or sunken surfaces, `border`/`structure` rules, text steps; `accent` only for selected, current, open and active | `preset`, `tone` or `color` |
| `Avatar` | new `variant="plain"`: initials in `text` on `surface-sunken`, or the photo; a circle | `variant="cornerCut"`/`"neon"`, `gradient`, `variant="bracket"` |
| `NotificationPreview`, `Checklist` | stone, white and ink literals replaced by `border`, `surface-raised`, `text`; status tiles on `success`/`danger`/`info` | none |

Call sites: `packages/app/screens/NativeScreen.tsx:117` (labs) gains `scheme="night"`. `Charts.stories.tsx:72,73` gain `surface="night"`. The `DataTable` labs stories (`Neon`, `LabsSquareShell`) pass `surface="night"` and a preset. Everything else on an ATELIER route takes the default with no edit: `SquareSettings.tsx` (Card ×4, ConfirmDestructive), `RoomEditorScreen.tsx` (Banner, ConfirmDestructive), the account screens' Banners, and the three `packages/payload/src/admin` tables. Left neon by default, recorded in DECISIONS: the chart family and `progress/` loaders, which no route renders, and the NeonBlade ports `CardSlider`, `NeonCheckbox` and `NeonSwitch`. Story ids that changed are listed in the checklist (removed rows point at the component's States and Labs rows).

Not verified for the new face: native rendering of `bg-accent/10` and `bg-accent/30` (opacity on a `light-dark()` token) under Uniwind. On web in dark mode, the `@expo/ui` sheet's handle strip stays on its own inline fill (near-black, slightly off `surface-raised`). One line in `packages/theme` would set `[data-expo-ui-bottom-sheet-panel]` to `surface-raised`; that is for the tokens lane.

### Motif slots (after #119)

- `Image` `darkSrc` and the exported `SchemeArt` type: one piece of art, a source per scheme. Web renders both and CSS shows the one for the scheme in force (no hydration flash); native picks by `useColorScheme()`.
- `EmptyState` `art`: a `SchemeArt` (for example `motifImage('empty')`) drawn at its own aspect in the illustration slot.
- `Divider` (`packages/ui/layout/Divider.tsx`): a `role="separator"` hairline, or with `art` the `divider` motif band.
- Studio+ plans card: not a kit component (it lives in `packages/app/screens/membership`), so no slot here; DECISIONS row. Nothing is wired on routes.
- Stories: `Layout/Divider` · States, `UI/Image` · Scheme Art, `UI/EmptyState` · With Scheme Art. Light and dark captures differ as expected (lines in the `structure` light step on paper, the dark step on night).

### Exports

`packages/ui/package.json`: `./StatusDot`, `./charts`, `./charts/StatCard`.

### Payment radius (item 4)

Landed by the controls lane in #118 (`controlShape` in `packages/theme/tokens.ts`, used by `appearance.ts` and `StripePayment.native.tsx`; their DECISIONS row). This lane had written the same fix as `paymentShapes`; on rebase it took `controlShape` and dropped its own, so the theme has one export for it.

### Baselines (only shrink)

Rebased on `72159e9` (#118, controls). Rewritten with `--write-baseline` and compared key by key with `origin/main`: nothing added or grown.

- Radius: `origin/main` 35 → 10. Before the rebase this lane had taken W1's 51 to 35 on its own (InboxScreen, DropZone/EmptyState/VirtualList/Container stories, StatusRow, TabBar.web, PaneToggle, SidebarSection, CardSlider.web, NeonCheckbox, dialog-card); several of those the controls lane also cleared in #118. After the rebase: `cards/neon-field.ts` ×2, `audio/PlayerShell.tsx`, `elements/Timeline.tsx` ×3, `motion-recipes/BagTravel.{web,native}.tsx`, `foundation.stories.tsx` ×4, `primitives/primitives.stories.tsx` ×3.
- Colour: `origin/main` 123 → 98: 24 from `CardSlider.stories.tsx` (drawn sample art replaced by catalog photos), 1 from `Card.stories.tsx` (the neon play test that read a computed `rgb()`).
- `node tooling/verify-radius.mjs --strict` after this PR, 10 findings, none in a kit surface:
  - W3 (`packages/app`): `screens/ImmersiveScreen.tsx:15,16` (orbit rings in the `/immersive` fallback), `screens/parts.tsx:13,14` (`ScreenFrame` glow discs on `/immersive`, `/game`, `/native`, `/hybrid`), `screens/ShowcaseScreen.tsx:24,25` (`/labs` glow discs), `storefront/parts.tsx:60` (`SwatchButton`, which nothing renders).
  - Labs: `packages/camera/lab-ui.tsx:26,87` (Camera Lab, reached only from `NativeScreen` on `/native`), `packages/ui/cursors/shapes.tsx:59` (no route imports `cursors/`; grep below).

### Labs-only folders (item 3)

`/Volumes/QNX/work/atelier-ui-w2s-labsgrep.sh`, output in `/Volumes/QNX/work/atelier-ui-w2s-labsgrep.log`:

```
$ grep -rnE "(from|import\()\s*['\"](@acme/ui/(neon|cursors|future|gpu)|[./]+.*/ui/(neon|cursors|future|gpu))" apps packages   (node_modules, .next and packages/ui excluded)
grep exit: 1 (no match)
$ every name exported by packages/ui/{neon,cursors,future,gpu}/index.ts as a whole word in apps/web/app, apps/mobile/app, packages/app (stories excluded)
packages/app/spaces/FloorPlan.tsx:12  const withAlpha = ...   (a local helper with the same name as neon's `withAlpha`, not an import)
```

No ATELIER route imports those folders, directly or through the `@acme/ui` barrel. The kit itself still uses `neon/CornerCutFrame` inside `Card` (`rounded={false}` labs look) and `TabBar`.

### Storybook (items 7a and 7b)

- `preview.ts`: the theme decorator sets `document.documentElement.dataset.theme` (`light`, `dark`, or `system`) instead of an inline `color-scheme`, which the built CSS ignores. Checked on the static build: `ui-banner--info` body background rgb(248, 247, 244) light, rgb(22, 23, 20) dark; `ui-image--fill` the same. Sweep result in Screenshots.
- `preview-head.html` deleted. Its two jobs moved to `.storybook/runtime-shims.ts`, imported first by `preview.ts` and by `vitest.setup.ts`: the `globalThis.process` / `global` shim and an empty-data-URL icon link created with `document.createElement`. The static build makes no `/favicon.ico` request and `typeof process` is `object` in the story frame.
- `main.ts` defines `process.env.__NEXT_IMAGE_OPTS` (next 16.4.6 default sizes, `unoptimized: true`). Before it, every catalog `Photo` in Storybook requested `/_next/image?url=…` and rendered as a broken image (W0's BEFORE captures of screens with photos show this too).

### Stories

Two forks wrote the stories under my brief (batch A: Card, EditorialCard, Image, Photo, Lightbox, Dialog, ResponsiveDialog, ConfirmDestructive, BottomSheet, Menu, Tooltip, Toast, Banner, StatusDot, SceneFrame, Avatar, NotificationPreview, BentoGrid, Container; batch B: DataTable, DataTable host, List, VirtualList, KeyValueList, Pagination, EmptyState, ErrorMessage, LoadingSkeleton, TabBar, TabBarAccessory, Toolbar, Collapsible, Checklist, DropZone, StatusRow, Timestamp, MaskedValue, StatCard, CardSlider, Cards/All, Charts, Progress). Each component has a `States` story; a state a component does not have is named in that story's JSDoc rather than faked. Remote picsum and pravatar images were replaced by `@acme/assets/images`. Stories that used bare `useState` now use `useInstanceStore`.

## Commands and results

Node 24.22.3, pnpm 12.25.1 (`/Volumes/QNX/work/atelier-ui-w2s-env.sh`). Logs in `/Volumes/QNX/work/atelier-ui-w2s-logs/`.

| Command | Result |
|---|---|
| `pnpm install --frozen-lockfile` | pass (`Done in 3.7s using pnpm v12.25.1`) |
| `pnpm typecheck` | pass, 19 of 19 tasks |
| `pnpm lint` | pass, 19 of 19 tasks; one warning, pre-existing (`packages/ui/scheduling/AdminSchedule.tsx` import/first) |
| `pnpm verify:semantic-ui` | pass: 1696 source files, 0 raw intrinsic occurrences |
| `pnpm verify:routes` | pass |
| `pnpm verify:radius` | pass (ratchet): 10 of 10 baseline findings, baseline 35 → 10 |
| `node tooling/verify-radius.mjs --strict` | exit 1, 10 findings: all in `packages/app` (W3) and labs (`packages/camera/lab-ui.tsx`, `packages/ui/cursors/shapes.tsx`), listed under Baselines. Not flipped to `--strict` (orchestrator's step) |
| `pnpm verify:colour` | pass (ratchet): 98 of 98, baseline 123 → 98 |
| `node tooling/verify-radius.mjs --self-test`, `node tooling/verify-colour.mjs --self-test` | pass |
| `pnpm --filter @acme/ui test` | 340 pass, 0 fail (includes the new `nestedRadius` and `RADIUS_STEPS` tests) |
| `pnpm --filter @acme/theme test` | 871 pass, 0 fail |
| `pnpm --filter @acme/app test` | 123 pass, 0 fail |
| `pnpm --filter @acme/commerce test` | 51 pass, 0 fail |
| `pnpm --filter @acme/assets test` | pass |
| `apps/storybook` `pnpm test` (vitest, Chromium) | final run on the last commit: 400 of 400, 100 files (story count fell as the labs stories were merged). One earlier full run in this session failed `ProductScreen.stories.tsx > Payload Content` ("expected fetch to be called"); `npx vitest run ProductScreen.stories` then passed 3 of 3 three times. W1 recorded the same story failing on `origin/main`: a load-dependent flake, untouched by this PR |
| `pnpm build:web` | pass |
| `npx storybook build` (`apps/storybook`) | pass |
| `node tooling/ui-sweep-storybook.mjs --static …` | last full sweep after the ATELIER-face pass: 800 captures, 0 failed, 0 page errors |
| `@acme/spatial` tests | the package has no `test` script |

## Screenshots

`docs/evidence/ui-pass/visual/w2-surfaces/`: 198 stories × light and dark = 396 PNGs (re-shot after the ATELIER-face pass) plus `manifest.json` (story id, title, theme, file). Playwright Chromium 1.65.1 at 1024 px, reduced motion, against the static Storybook build, through `tooling/ui-sweep-storybook.mjs`. Browser renders, not device evidence.

How they were read: every light capture was trimmed to its content and packed at native scale into 1560 px review pages (58 pages for the final set) and opened; dark captures were checked by content hash against light (below) and by opening the dark pages for Card, Photo, Bento, DataTable, Banner, BottomSheet and EmptyState. Pages for the stories reshot after the last fixes were opened again. Findings from the reads that changed code: notch and beam cards square, CardSlider slides square, catalog photos broken in Storybook, dialog and audio copy dark-on-night, sheet surface inset inside the panel, DataTable header cells stacked, Timeline platforms square with unreadable titles, story caption in default black. Each is fixed above. Still failing: the Lightbox photo's own edges (letterboxed inside the rounded stage), recorded as FAIL in the checklist.

Dark mode (item 7a): of the 404 stories in the full sweep, 28 have byte-identical light and dark captures, down from W0's 320 of 337. All 28 draw a full night panel that does not follow the scheme on purpose: HolographicTerrain ×5, the NeonBlade card and chart demos (`cards-all--all`, `cards-card-slider--playground|states`, `charts-*` ×14), `cursors--drawings`, `foundation-neon-primitives--primitives`, and `text--blur|glitch|neon-glow|outline`.

Checklist: `docs/design/ui-pass/CHECKLIST.md` component rows for this lane's components now carry the AFTER links and a verdict for radius, images and states; 165 rows updated and 45 added for new stories. The other columns stay NOT VERIFIED for the W3/W7 lanes; no row is marked PASS overall.

## NOT VERIFIED

- Native rendering of every change (Skia `addOval` Avatar, native `CornerCutFrame` clipping, `SceneFrame` around the Viro navigator, PaymentSheet `shapes.borderRadius`): typecheck only. Devices run in W7.
- Stripe Payment Element at 8px: the `appearance.variables.borderRadius` value is typed and passed; the Elements iframe was not rendered (needs a live Stripe session).
- Route-level captures (configurator, product viewer, immersive, inbox) after this change: the lane captured Storybook only; the routes are W3's to sweep.
- Lightbox: the photo is letterboxed with `contentFit="contain"` inside the rounded stage, so its own edges stay square. Rounding the picture needs its aspect ratio, which `LightboxProps.images` (URL strings) does not carry. FAIL in the checklist; DECISIONS row.
- Storybook `layout/Container.stories.tsx` is outside `apps/storybook/.storybook/main.ts`'s story globs, so it builds into no capture (pre-existing); its radius line was fixed in source only.
- Contrast of the new `StatusDot` tones: they reuse role tokens W1 proved as text colours; a 3:1 non-text check on each tone against `surface` and `surface-raised` was not added to `contrast.ts`.

## Open questions

- Controls lane: Menu items and List rows. #118 moved Menu items to a sunken row on `rounded-sm`; `List.web.tsx` rows still draw a 4px tone `border-l` on hover and selection, which Impeccable's craft floor refuses. Kept in this PR to avoid a second row look before the controls lane says whether List rows follow the Menu rows.
- Tokens lane: neutral elevation tokens from Meng To `beautiful-shadows` (the kit's `shadow-*` are neon glows).
- W3: the strict radius findings listed under Baselines; `PageSections.tsx` bento photos now round at the seam with the caption (Photo's default) and may want `rounded={false}` inside the clipping tile; `DataTable` page-surface header cells stack one per line at 740px wide (pre-existing, W0 capture `ui-datatable--empty-and-error--light.png` shows the same).
- Kit, pre-existing and not radius: `Checklist` failing rows set the label flush against the icon tile (no gap) when the row has an `href`.

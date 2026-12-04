# ATELIER Phase 0 audit

A1 (repo cartographer), 2026-11-28. Section 6 of `ATELIER-MASTER-PROMPT-v2.md`, items 1 to 10, plus item 11 (repo-wide outdated table, added by decision 15) and the law 11 search. Docs only; no feature code.

## What was read

| Source | Revision |
| --- | --- |
| universal-spatial-starter (this repo) | `main` at `f3fe42d3ece4a3a960e220c09596cd26f9d93c3a` ("ci(perf): bundle size budgets and probe check (Phase 6) (#20)"), fresh clone, `pnpm install --frozen-lockfile` exit 0 (1225 packages, pnpm 12.8.1, Node 24.15.0) |
| NYC-MON, read-only at `~/nyc-mon` | local HEAD `718994d85af6f03c31f51e9fd35c96089623a018` (branch `spike/pixi3d-kit`, 2026-11-25). GitHub `main` is `5ed8cf8322c685c86dbe03f4ac7b801255d1b907` (2026-11-02), an ancestor 19 commits behind. The audited `packages/payload`, `packages/auth`, `apps/admin-vite` and ADRs are identical in both; `patches/` and `pnpm-workspace.yaml` differ (item 5). Builds ran in a throwaway clone, since deleted. |
| Payload ecommerce template | `payloadcms/payload` at `9402c414cfb0b4b863d52a8ad3b5e99bad2025f9` (2026-11-28T05:35:27Z), `templates/ecommerce`, read with `gh api` and a sparse checkout, since deleted |
| Web Designer Pro | `~/.claude/skills/web-designer-pro` and `~/Downloads/Web Designer Pro/`, read-only |
| npm registry | `npm view` on 2026-11-28 |
| Docs fetched 2026-11-28 | https://docs.expo.dev/versions/latest/sdk/router/native-tabs/ · https://docs.expo.dev/versions/latest/sdk/ui/jetpack-compose/extending/ · https://github.com/material-components/material-components-android/blob/master/docs/components/BottomNavigation.md · Fishjam, RevenueCat, Better Auth and Resend pages listed in item 10 |

Status words: PASS, FAIL, NOT VERIFIED (law 13). No device or simulator was used for this audit.

## Owner decisions applied while auditing

Three decisions changed during the audit, and each section below follows them. `DECISIONS.md` has the full rows.

- Navigation: keep PR #19. Every native foldable, folded or open, keeps the right rail with the menu at the bottom and 20 px of top padding. Item 1 lists that policy as kept.
- Q4: Payload is the newest `beta` dist-tag, `4.0.0-beta.12` today, not NYC-MON's `4.0.0-beta.6`. Item 6 checks both.
- Q15: every package goes to its newest npm release. Items 10 and 11 give those versions.

## Findings that change the plan

1. **React 19.3.0 is rejected by Payload beta.12.** Every React-peered `@payloadcms/*` package at `4.0.0-beta.12` peers `react ^19.3.1` (`npm view @payloadcms/plugin-ecommerce@4.0.0-beta.12 peerDependencies` → `"react":"^19.3.1"`). The starter forces 19.3.0 through `pnpm-workspace.yaml` `overrides` and the catalog. W0's dependency sweep has to move both to 19.3.1; React Native 0.88.1 peers `react ^19.3.0`, which accepts it.
2. **The Node floor rises.** `@delmaredigital/payload-better-auth@0.40.0-next.x` declares `engines.node >=24.22.1`, `payload@4.0.0-beta.12` declares `^24.22.3 || >=26.13.1` (item 7). The starter allows `>=24.15.0` (`package.json` `engines`, `.nvmrc`).
3. **payload-better-auth 0.40.0-next.2 is not a drop-in.** NYC-MON's next.0 patch fails to apply to it (hunk 3); next.2 imports `drizzle-orm`, which breaks the admin-vite build; and the Payload `APIError` translation bug the patch fixes is still there. With next.0 and its patch, beta.12 builds. Item 6.
4. **NYC-MON's console has one beta.12 type error.** `packages/payload/src/admin/console/Shell.tsx(185,80)`: `useTheme().setTheme` no longer takes `'auto'` in `@payloadcms/ui@4.0.0-beta.12`; `useRootTheme` does. The port fixes it.
5. **Every auth patch is still needed**, except the JWKS double-s slug half, which next.2 fixed upstream. better-auth 1.7.29 (published today) still has all three bugs. Item 6.
6. **The master prompt's auth pins are stale.** It names better-auth 1.7.10 and patches `@better-auth__core@1.7.10`, `better-auth@1.7.10`, `better-call@1.4.2`. Those match NYC-MON GitHub `main`; local HEAD pins better-auth 1.7.28 and has `@better-auth__core@1.7.28.patch` and `better-call@1.4.6.patch`, with the better-auth patch dropped. Item 5.
7. **`sidebarAdaptable` is real.** The prompt says it is "not on the Expo page". It is in the installed `expo-router` 58.0.33 types and on the SDK 58 API page (item 2). Neither it nor `preferredPlacement` moves the sidebar to the trailing edge, so decision 11 holds.
8. **No installed API renders an Android navigation rail**, in `expo-router`, `react-native-screens` or `@expo/ui`. The Compose rail is ours (item 3 gives the documented extension path).
9. **The template map in W5 has small errors**: the storefront group is `(app)`, not `(frontend)`; the seed is a Next route (`POST /next/seed`), not a Payload endpoint; products get three layout blocks, not eight; `accessToken` is template code, not a plugin feature. Item 7.
10. **`react-native-purchases` 12 is SPM-only on iOS.** Whether it builds beside CocoaPods-based Fishjam in one app is NOT VERIFIED. Item 10.

Nothing found here blocks W0. Findings 1 and 2 are W0 work (the dependency sweep); findings 3–5 block W4 until the patches are rebased.


## 1. Shell

Read at `f3fe42d`: `packages/app/screens/AppShell.tsx`, `apps/mobile/app/_layout.tsx`, `packages/ui/use-adaptive-navigation-placement.ts`, `packages/ui/use-adaptive-navigation-placement.web.ts` and the pure policy `packages/ui/adaptive-navigation.ts`.

How it works today:

- `apps/mobile/app/_layout.tsx:24-26` wraps one expo-router `Stack` (header hidden) in `AppShell`. `apps/web/app/layout.tsx` imports the same `AppShell` for Next.js. Both apps share one shell component.
- `apps/mobile/app/_layout.tsx:16` calls `setThemePreference("dark")` before the first frame, and `:21` sets `StatusBar style="light"`. Decision 12 (system theme) replaces both.
- `AppShell.tsx:14-20` hard-codes five `DESTINATIONS` (`/`, `/native`, `/hybrid`, `/game`, `/immersive`). Labels, icons and order live in the component, not in a registry.
- `AppShell.tsx:98` reads `useAdaptiveNavigationPlacement()`. Native uses `use-adaptive-navigation-placement.ts:45-68`: window size class, window height, safe-area insets, reserved regions (fold hinges), `useDeviceCapabilities`, and a zustand store that remembers a device was seen as foldable (`:26`, `:52-54`), so folding never turns the rail off. Web uses `use-adaptive-navigation-placement.web.ts:21-34`, which passes `platform: 'other'` and holds `compact` until hydration (`:24-29`).
- The policy `adaptive-navigation.ts:64-88`:
  - web (`platform: 'other'`) gets bottom tabs when compact and header links otherwise; web never gets a rail (`:67-70`);
  - foldables, tablets and headsets get a rail on the physical right edge, `position: 'right'` even in RTL (`:30`, `:75-82`);
  - an identified phone keeps bottom tabs in every orientation (`:74`);
  - an Apple hardware column of 64 pt or more on the right edge becomes `apple-hardware-rail` and its width is used as the rail width (`use-adaptive-navigation-placement.ts:25-36`, `adaptive-navigation.ts:72-73`, `AppShell.tsx:103`);
  - `menuInRail: rail && foldable` (`:86`): on a native foldable the menu button moves from the header to the bottom of the rail. This is PR #19 (`87a8853`).
- The rail is a JS `Nav` with `pt-5` (20 px top padding) and a left border (`AppShell.tsx:116-119`); destinations scroll in a `ScrollView` (`:121-157`); the menu button sits below the scroll area with `border-t py-3` when `menuInRail` (`:158`); otherwise the menu button is in the header (`:185`).
- The compact bar is the same JS `Nav` laid out horizontally, 72 high, with a raised Scan button in the middle on native (`:118`, `:128-156`, `ScanButton` `:74-88`).
- The menu is a full-screen React Native `Modal` with `animationType="fade"` listing the same five destinations (`:190-213`). Its open state is a `useInstanceStore` (`:94-97`) and it closes on route change.
- Web adds header links at `md` and up (`:174-184`); the menu button is `md:hidden` on web (`:110`).
- Camera Lab is an overlay, not a route: a second `Modal` in `packages/camera/lab-ui.tsx:78`, opened by `useCameraLabStore` (`packages/app/state.ts:65`) from the Scan button (`AppShell.tsx:214`).
- The shell forces `direction: 'ltr'` on the outer row (`:163`) and restores RTL only inside the content column (`:164`), which is how the rail stays physically right in RTL.

Keep:

| What | Where | Why |
| --- | --- | --- |
| The placement policy and its tests | `packages/ui/adaptive-navigation.ts`, `packages/ui/adaptive-navigation.test.ts` | Pure and covered by `node --test`; the W2 hosts consume its output instead of re-deriving posture. |
| The live inputs: size class, reserved regions (hinge), device capabilities, hardware edge column, remembered foldable | `use-adaptive-navigation-placement.ts:21-68`, `apps/mobile/modules/reserved-regions/*` | Posture and hardware-width logic the prompt says to keep (W2). |
| The PR #19 placement policy, unchanged: every native foldable, folded or open, gets the right rail with the menu at the bottom; 20 px rail top padding | `adaptive-navigation.ts:58-63`, `:71`, `:86`; `AppShell.tsx:119` (`pt-5`), `:158`, `:185`; tests `adaptive-navigation.test.ts:58-62` | Owner decision 2026-11-28 ("keep PR #19"). This overrides the prompt's navigation spec for folded foldables. |
| Physical-right placement in RTL | `adaptive-navigation.ts:30`, `AppShell.tsx:163-164` | The spec says the rail is always on the right. |
| Web hydration guard | `use-adaptive-navigation-placement.web.ts:8-29` | Prevents a server/client layout mismatch. |

Replace:

| What | Where | Replaced by |
| --- | --- | --- |
| The hard-coded `DESTINATIONS` array and the web header link list | `AppShell.tsx:14-20`, `:174-184` | The W0 typed registry (`packages/app/navigation/registry.ts`). |
| The JS rail (`Nav` + `ScrollView` + `Destination`) on native | `AppShell.tsx:29-72`, `:115-160` | Compose `NavigationRail` (Android) and an owned SwiftUI rail (Apple), per W2 and decision 11. The JS rail survives only as the web `<nav>` rail. |
| The JS compact bar on native | `AppShell.tsx:118-156` | `NativeTabs` from `expo-router/native-tabs` (item 2). |
| The full-screen `Modal` menu | `AppShell.tsx:190-213` | The left drawer (Material 3 modal drawer, Apple leading panel, Kinetrell panel on web). |
| The raised Scan button in the tab bar | `AppShell.tsx:74-88`, `:137-145` | Nothing in the bar; native tabs cannot host a custom raised button. Camera Lab moves into the labs group (item 9). |
| Forced dark theme | `apps/mobile/app/_layout.tsx:16`, `:21` | System theme (decision 12). |
| Web: no rail at medium and wider | `adaptive-navigation.ts:67-70` | The spec asks for a right rail on web and desktop. This is a web-only policy change; the native branches stay as they are. |

## 2. Native tabs (expo-router 58.0.33)

Installed path: `node_modules/.pnpm/expo-router@58.0.33_cb310a654b8a4336c0bd83c6d3b5823c/node_modules/expo-router` (version read from its `package.json`). Paths below are relative to that package. react-native-screens is 4.30.1 (`react-native-screens/package.json`), which hosts the native views.

| Question | Answer | Citation |
| --- | --- | --- |
| Entry points | `expo-router/native-tabs` and the older alias `expo-router/unstable-native-tabs`. Also `expo-router/unstable-split-view`. | `package.json` `exports["./native-tabs"]` → `build/native-tabs/index.js`; `exports["./unstable-native-tabs"]`; `exports["./unstable-split-view"]` |
| Exports of `expo-router/native-tabs` | Values: `NativeTabs`, `NativeTabTrigger`, `createNativeTabsProps`. Types: `NativeTabsTriggerLabelProps`, `SrcIcon`, `SFSymbolIcon`, `XcassetIcon`, `DrawableIcon`, `MaterialIcon`, `NativeTabsTriggerIconProps`, `NativeTabsTriggerBadgeProps`, `NativeTabsBottomAccessoryProps`, `IconRenderingMode`, `NativeTabsProps`, `NativeTabTriggerProps`, `NativeTabsLabelStyle`, `NativeTabsHostNativeProps`, `SymbolOrImageSource`, `NativeTabsTabBarItemLabelVisibilityMode`, `NativeTabsBlurEffect`, `NativeTabsTabBarMinimizeBehavior`, `NativeTabsTabBarItemRole`. | `build/native-tabs/index.d.ts:1-5` |
| `preferredPlacement` | `preferredPlacement?: 'automatic' \| 'sidebar' \| 'tabBar'`, iOS 27+. It picks sidebar or tab bar, not an edge; setting it also enables `sidebarAdaptable`. Native side sets `UITabBarController.sidebar.preferredPlacement` under `@available(iOS 27.0, *)` and logs a warning on older iOS. | `build/native-tabs/types.d.ts:351-358`; `react-native-screens/ios/tabs/host/RNSTabsHostComponentView.mm:316-327` |
| `sidebarAdaptable` | Present in the installed types: `sidebarAdaptable?: boolean`, iOS 18+, "The sidebar shows only on iPad, and on iOS 27 and later on larger iPhone models in landscape orientation." The master prompt's "Not on the Expo page" is out of date: it is in the installed types and on the SDK 58 API page (fetched 2026-11-28). | `build/native-tabs/types.d.ts:345-350`; https://docs.expo.dev/versions/latest/sdk/router/native-tabs/ (read 2026-11-28, "Reference (v58.0.0)") |
| Five-tab Android limit | Enforced natively: `TabsHost.mountReactSubviewAt` throws when `index >= container.bottomNavigationView.maxItemCount` ("BottomNavigationView supports at most … items"). The host is Material `BottomNavigationView` from `com.google.android.material:material:1.13.0`; Material documents "`BottomNavigationView` does not support more than 5 `menu` items." The Expo page does not state a number. | `react-native-screens/android/src/main/java/com/swmansion/rnscreens/gamma/tabs/host/TabsHost.kt:85-92`; `react-native-screens/android/build.gradle:231`; https://github.com/material-components/material-components-android/blob/master/docs/components/BottomNavigation.md (read 2026-11-28) |
| No nesting | `NativeTabsContent` throws "Nesting Native Tabs inside each other is not supported natively. Use JS tabs for nesting instead." when a `NativeTabsContext` is already present. | `build/native-tabs/NativeBottomTabsNavigator.js:127-130` |
| Static tabs | Tabs are static in practice: changing the visible set remounts the navigator and resets every tab's state, with a dev warning telling you to keep the same visible tabs or move the condition to a parent layout. The API page says "Dynamically hiding tabs will remount the navigator and the state will be reset." Triggers must be declared in the layout with a `name` and without `component`/`getComponent`. | `build/native-tabs/NativeBottomTabsNavigator.js:108-122`; `build/native-tabs/NativeTabTrigger.js:235`, `:242`; API page above |
| Android rail | None. The Android view is Material `NavigationBar` colours on a `BottomNavigationView` (`build/native-tabs/appearance.android.js:17-28`, `TabsHost.kt:89`). A search of the installed `.kt`, `.java`, `.swift` and `.d.ts` files under `node_modules/.pnpm` for `NavigationRail` returned no file. | grep run 2026-11-28 in the clone, zero hits |
| Trailing-edge placement | None. `preferredPlacement` accepts only `automatic`, `sidebar`, `tabBar` (`types.d.ts:358`); react-native-screens pins each `UITab` to `UITabPlacementFixed` (`RNSTabBarController.mm:722-727`) and maps the sidebar setting to UIKit's sidebar-vs-tab-bar choice (`RNSTabsHostComponentView.mm:316-322`). The UIKit sidebar is a leading-edge control; nothing installed moves it to the trailing edge. | as cited |

Consequences for W2: compact phones get `NativeTabs` with exactly five triggers (Shop, Spaces, Showroom, Inbox, Account); the labs group cannot be a tab (it is flagged, and a flag flip would remount the tabs, `NativeBottomTabsNavigator.js:121`); the Android rail and the Apple right rail are native code we own (decision 11 holds, see DECISIONS.md).

## 3. `@expo/ui` 58.0.30

Installed path: `apps/mobile/node_modules/@expo/ui` (version from `package.json`). Export map (`package.json` `exports`): `.`, `./swift-ui`, `./swift-ui/modifiers`, `./jetpack-compose`, `./jetpack-compose/modifiers`, `./community/{datetime-picker,bottom-sheet,segmented-control,picker,slider,masked-view,menu,pager-view}`, `./babel-plugin`.

**Universal** (`.` → `src/universal/index.ts:1-20`): `Host`, `Column`, `Row`, `Text`, `Button`, `ScrollView`, `Switch`, `Slider`, `Checkbox`, `BottomSheet`, `Collapsible`, `FieldGroup`, `Icon`, `List`, `ListItem`, `Picker`, `RNHostView`, `Spacer`, `State`, `TextInput`.

**SwiftUI** (`./swift-ui` → `src/swift-ui/index.tsx:1-66`): `AccessoryWidgetBackground`, `Alert`, `BottomSheet`, `Button`, `Chart`, `ColorPicker`, `ContentUnavailableView`, `ConfirmationDialog`, `ControlGroup`, `ContextMenu`, `DatePicker`, `Divider`, `DisclosureGroup`, `Form`, `Gauge`, `Host`, `Image`, `Label`, `LabeledContent`, `HStack`, `LazyHStack`, `LazyVStack`, `VStack`, `ZStack`, `Group`, `List`, `Menu`, `NavigationDestination`, `NavigationLink`, `NavigationSplitView`, `ArrangementView`, `NavigationStack`, `Picker`, `ProgressView`, `Section`, `ShareLink`, `Slider`, `Spacer`, `Stepper`, `SwipeActions`, `Text`, `SyncToggle`, `TabView`, `Toolbar`, `Toggle`, `TextField`, `SecureField`, `Namespace`, `GlassEffectContainer`, `ScrollView`, `Shapes`, `Mask`, `Overlay`, `Background`, `Popover`, `Grid`, `RNHostView`, `Link`; plus `useNativeState`, `useWorkletCallback`, `withAnimation`. Modifiers: 177 exports in `src/swift-ui/modifiers/index.ts`.

**Jetpack Compose** (`./jetpack-compose` → `src/jetpack-compose/index.ts:3-81`): `AlertDialog`, `Badge`, `BadgedBox`, `BasicAlertDialog`, `Card`, `Checkbox`, `Chip`, `Button`, colors, `Icon`, `Image`, `IconButton`, `DropdownMenu`, `ExposedDropdownMenuBox`, `Divider`, `Host`, `LazyColumn`, `LazyRow`, `ListItem`, `RNHostView`, `DatePicker`, `SegmentedButton`, `Progress`, `RangeSlider`, `Slider`, `Spacer`, `SplitButtonLayout`, `Switch`, `SyncSwitch`, `TextField`, `OutlinedTextField`, `BasicTextField`, `ToggleButton`, `Shape`, `ModalBottomSheet`, `NavigationBar`, `Carousel`, `HorizontalPager`, `SearchBar`, `Snackbar`, `DockedSearchBar`, `HorizontalFloatingToolbar`, `TopAppBar`, `FloatingActionButton`, `PullToRefreshBox`, `RadioButton`, `Surface`, `Text`, `Tooltip`, `LoadingIndicator`, `AnimatedVisibility`, `Box`, `Row`, `Column`, `CompositionLocalProvider`, `FlowRow`; plus `useNativeState`, `useWorkletCallback`.

What is missing for ATELIER navigation: no `NavigationRail`, `NavigationSuiteScaffold` or `ModalNavigationDrawer` in Compose (JS exports above; the Android sources `android/src/main/java/expo/modules/ui/` have `NavigationBarView.kt`, which wraps `androidx.compose.material3.NavigationBar` at `:4`, `:52`, and no rail). SwiftUI has `NavigationSplitView` with a `sidebar` column (`src/swift-ui/NavigationSplitView/index.tsx:7-12`), which is the leading sidebar, not a trailing rail.

**Extending Compose** (https://docs.expo.dev/versions/latest/sdk/ui/jetpack-compose/extending/, read 2026-11-28, "Reference (v58.0.0)", Android only): a local Expo module (`npx create-expo-module@latest --local`) with the Compose compiler plugin, `buildFeatures { compose true }` and a dependency on `project(':expo-ui')`; a props class annotated `@OptimizedComposeProps` implementing `ComposeProps` with a `modifiers: ModifierList` field; a `@Composable fun FunctionalComposableScope.<Name>Content(props)` that applies `ModifierRegistry.applyModifiers(...)` and renders `Children(UIComposableScope())`; registration with `ExpoUIView<Props>("<Name>") { Content { … } }` inside `ModuleDefinition`; on the JS side `requireNativeView<Props>('<Module>', '<Name>')` from `expo`, props extending `PrimitiveBaseProps` from `@expo/ui/jetpack-compose`, rendered inside `<Host>`. Custom modifiers register through `ModifierRegistry.register` in `OnCreate`. The page needs a development build. It covers no SwiftUI extension, so the Apple rail is a local Expo module view (decision per seam goes in the W0 ADR).

The starter already uses `@expo/ui` in `packages/ui`: 8 files import the root, plus `@expo/ui/community/menu` (2), `@expo/ui/community/segmented-control` (1), `@expo/ui/jetpack-compose` (1, `packages/ui/Slider.android.tsx`) and `@expo/ui/swift-ui/modifiers` (1) (`git grep` at `f3fe42d`).

## 4. Routes

`tooling/verify-five-routes.mjs:10` expects exactly `['/', '/game', '/hybrid', '/immersive', '/native']`. It derives Expo routes from every `.ts(x)` under `apps/mobile/app` except `_layout` and `+special` files, stripping groups and `index` (`:19-24`), and Next routes from every `page.tsx` under `apps/web/app` (`:26-31`), then fails if either set differs (`:33-41`). CI runs it at `.github/workflows/ci.yml:39`. Two things it does not handle and W0 must: dynamic segments (`[slug]`) are compared as literal strings, and it assumes both apps have the same route set.

Constraints on the new manifest:

- Native tabs are static and capped at five (item 2), so the five tab roots are fixed and labs cannot be a tab.
- Expo Router route files cannot use platform extensions (expo-ui skill note; the starter already follows this), so a native-only route (AR) is a route file that renders a fallback on web, or the registry marks it `native` and the guard skips it for web.
- `docs/perf/budgets.json` keys web budgets by route. A route without a budget is checked against the median (`docs/perf/scripts/check-budgets.py:56-59`), and a budgeted route missing from the build only produces a note (`:60-61`). Moving the showcase off `/` therefore does not fail CI, but the `/` budget (239004 bytes) was measured for the showcase and needs re-baselining.

Proposed registry (W0). `surface`: `tab`, `drawer`, `action` (global action), `stack` (pushed). `apps`: which app must contain the route. Role gates use the six roles from W4; flags: `labs`, `studioPlus`.

| Route | Surface | Apps | Gate / flag | Source |
| --- | --- | --- | --- | --- |
| `/` (Shop home, a `pages` document) | tab: Shop | mobile, web | none | template `/` |
| `/spaces`, `/spaces/[id]` | tab: Spaces / stack | mobile, web | sign-in for saved rooms | ATELIER |
| `/showroom`, `/showroom/[slug]` | tab: Showroom / stack | mobile, web | none | ATELIER |
| `/inbox`, `/inbox/[id]` | tab: Inbox / stack | mobile, web | customer or staff | ATELIER (decision 9) |
| `/account`, `/account/addresses`, `/account/settings` | tab: Account / stack | mobile, web | customer | template `/account`, `/account/addresses` |
| `/search` | action | mobile, web | none | ATELIER |
| `/bag` | action | mobile, web | none | ATELIER (template has a cart modal, see item 7) |
| `/notifications` | action | mobile, web | customer | ATELIER |
| `/shop`, `/categories/[slug]`, `/collections/[slug]` | stack | mobile, web | none | template `/shop`; ATELIER taxonomy |
| `/products/[slug]` | stack | mobile, web | none | template |
| `/products/[slug]/configure` | stack | mobile, web | model approved | ATELIER W7 |
| `/products/[slug]/ar` | stack | mobile | model approved | ATELIER W7 |
| `/checkout`, `/checkout/confirm-order` | stack | mobile, web | guest or customer | template |
| `/orders`, `/orders/[id]`, `/orders/[id]/tracking` | drawer: My orders, Track delivery | mobile, web | customer, or guest with `accessToken` | template `/orders`, `/orders/[id]` |
| `/find-order` | stack | mobile, web | guest | template |
| `/wishlist`, `/returns`, `/samples`, `/recently-viewed` | drawer: shopping services | mobile, web | customer (recently viewed: device) | ATELIER |
| `/consultations`, `/consultations/[id]`, `/consultations/[id]/call` | drawer: design services | mobile, web | customer; staff for host | ATELIER W8 |
| `/quotes`, `/quotes/[id]` | drawer | mobile, web | customer, designer, sales-rep | ATELIER W8 |
| `/stores` | drawer: Store locator | mobile, web | none | ATELIER |
| `/studio-plus` | drawer: Studio+ | mobile, web | none | ATELIER W9 |
| `/gift-cards`, `/care`, `/settings` | drawer: customer services | mobile, web | none | ATELIER |
| `/sign-in`, `/onboarding` | stack | mobile, web | signed out | Better Auth (replaces template `login`, `create-account`, `forgot-password`, `logout`) |
| `/[slug]` (content pages: about, delivery and returns, care guides, contact, privacy, terms) | stack | web; mobile renders the same `pages` documents | none | template `/[slug]` |
| `/labs`, `/native`, `/hybrid`, `/game`, `/immersive` | drawer group: Starter labs | mobile, web | flag `labs` (on in development, off in production) | starter (decision 2) |

The four lab routes keep their paths so the Rive and Viro verify scripts and the existing web budgets stay valid; only the showcase moves from `/` to `/labs`. The rewritten `verify:routes` reads the registry, expands each app's file tree with dynamic segments normalised to `[param]`, and fails on any route in a tree that the registry does not list for that app, or any registry route missing from an app it names.

## 5. NYC-MON port list

Source repo: `~/nyc-mon`, read-only. Nothing was written, fetched, checked out or installed there. Paths below are relative to `~/nyc-mon` unless they start with `/`.

Fates:

- **PORT**: copy as is (at most a scope or package-name rename).
- **ADAPT**: copy the wiring, change what the reason column names (slugs, roles, copy, removed imports).
- **LEAVE**: stays in NYC-MON. Either product IP under Law 11 or a feature outside the port list.

### 0. Which revision this audit read

| Ref | SHA | Date | Source |
|---|---|---|---|
| Local HEAD (`spike/pixi3d-kit`) | `718994d85af6f03c31f51e9fd35c96089623a018` | Wed Nov 25 06:49:31 2026 -0500 | `git -C ~/nyc-mon log -1 --format='%H %cd'` |
| GitHub `main` | `5ed8cf8322c685c86dbe03f4ac7b801255d1b907` | 2026-11-02T04:11:53Z ("Merge pull request #133 from mikevocalz/feat/mon-keychain") | `gh api repos/mikevocalz/nyc-mon/commits/main` |

They differ. GitHub `main` is an ancestor of local HEAD (`git merge-base --is-ancestor` exit 0), and local HEAD is 19 commits ahead (`git rev-list --count 5ed8cf83..HEAD`). The local branch `spike/pixi3d-kit` does not exist on GitHub (`gh api .../branches/spike%2Fpixi3d-kit` returns 404). Its upstream is set to `origin/main`, but the 19 commits are unpushed. The working tree also has untracked files under `apps/admin-vite/public/viro/wasm/` (Roboto `.ttf` fonts), which are not tracked and not in this audit.

**This audit uses local HEAD `718994d8`.** Reasons: it is what the porting agents will read, and the commit that moved the catalog to npm latest (`154dd664`) and the one that dropped the better-auth patch (`11391190`) exist only there.

Path differences between the two revisions, for the audited directories (local `git ls-files` diffed against `gh api repos/mikevocalz/nyc-mon/git/trees/main?recursive=1`, tree not truncated):

- `packages/payload` (197 files), `packages/auth` (13), `apps/admin-vite` (51), `docs/adr/0001`, `0003`, both `0005`s: **identical path lists, and `git diff --stat 5ed8cf83 HEAD` over these paths shows no content change.**
- `patches/` differs (10 files local, 13 on main):

| Only on GitHub main | Only on local HEAD |
|---|---|
| `patches/@better-auth__core@1.7.10.patch` | `patches/@better-auth__core@1.7.28.patch` (rename, 75% similar) |
| `patches/better-auth@1.7.10.patch` | (dropped in `11391190`) |
| `patches/better-call@1.4.2.patch` | `patches/better-call@1.4.6.patch` (rename, 0 lines changed) |
| `patches/@rive-app__react-native@0.5.5.patch` | (dropped) |
| `patches/react-native-enriched-html@1.1.1.patch` | (dropped) |
| `patches/react-native-worklets@0.13.0.patch` | (dropped) |
| `patches/react-native-nitro-fetch@1.9.0.patch` | `patches/react-native-nitro-fetch@1.11.0.patch` (rename) |
| `patches/react-native-skia@3.8.1.patch` | `patches/react-native-skia@3.12.0.patch` (rename) |
| | `patches/metro-runtime@0.87.1.patch` (new) |

The master prompt's pins match GitHub `main`, not local HEAD. See section 2.

### 1. Per-file table

#### 1.1 `packages/payload` (197 tracked files)

##### Package root (4)

| path | fate | reason |
|---|---|---|
| `packages/payload/eslint.config.mjs` | PORT | 5-line base config; no product content. |
| `packages/payload/index.ts` | PORT | `createPayloadClient` typed REST reader (`index.ts:19`). Generic. Only the `@acme/payload` scope in the comment may change. |
| `packages/payload/package.json` | ADAPT | Exports `./admin/console/guardian-consent` (`:21`), `./admin/console/mon-models` (`:25`), `v1-adopt`/`v1-game`/`v1-memory`/`v1-mon-lingo`/`v1-mon-voice` (`:37-56`), `waitlist` (`:57`), `./auth/oauth` and `./auth/oauth/ui` (`:61-67`): drop all, rename `mon-models` export to `spatial-models`. Dependencies `@aws-sdk/client-sns` (SMS), `@better-auth/oauth-provider` (Alexa), `@acme/content` (Mon roster, used by `MonModels.ts:3`) go. `@payloadcms/plugin-mcp` stays only if ATELIER keeps the MCP endpoint (see section 6). |
| `packages/payload/tsconfig.json` | PORT | 9 lines, extends shared config. |

##### `src/__tests__/` (6)

| path | fate | reason |
|---|---|---|
| `packages/payload/src/__tests__/migration-discovery.test.ts` | ADAPT | Spawns Node and runs Payload's `readMigrationFiles` from repo root and `apps/admin-vite` (`:14-28`): wiring worth keeping. The expected list (`:33-46`) names NYC-MON migrations (`_waitlist`, `_alexa_oauth`, `_mon_models`, `_mon_gender`, `_companion_memory`, `_mon_lingo`, `_mon_babble_seed`, `_mon_art`); replace with ATELIER's. |
| `packages/payload/src/__tests__/migration-sql.test.ts` | ADAPT | Keep "creates the payload schema before first use" (`:33-41`; pins first migration name `20261004_213700` at `:35`, rename) and the CASCADE/`DROP CONSTRAINT` safety loop (`:52-61`). Drop the companion-memory schema test (`:43-50`, `nycmon_companion`). |
| `packages/payload/src/__tests__/mon-babble-seed.test.ts` | LEAVE | Mon babble lexicon seed (Decision 32), canon. |
| `packages/payload/src/__tests__/mon-lingo-seed.test.ts` | LEAVE | Mon lingo seed, canon. |
| `packages/payload/src/__tests__/readinessEnvironment.test.ts` | LEAVE | Tests Alexa/MCP/sim readiness. |
| `packages/payload/src/__tests__/readinessEnvironment.ts` | LEAVE | Imports `mcp-server/src/env.ts`, `auth/oauth/config.ts`, `web-sim/server/env.ts` (`:1-3`); Alexa+ production checks. |

##### `src/admin/` (1) and `src/admin/console/` top level (17)

| path | fate | reason |
|---|---|---|
| `packages/payload/src/admin/components.ts` | ADAPT | The `admin.components` seam (keep). Registers Mons/Consent/Callers views and NYC-MON logo; drop those, register ATELIER views. Comment cites DVNT/MoyoLearn (`:3-6`). |
| `packages/payload/src/admin/console/Chrome.tsx` | ADAPT | `ConsoleLogin` is the plugin's `loginViewComponent` (`payload.config.ts:107`), so the sign-in wiring (passkey via `consoleAuth`, `SURFACE_HEADER`) is needed. Section list `:14` has `callers`, `consent`, `mons`; brand components and copy are NYC-MON. |
| `packages/payload/src/admin/console/Redirects.tsx` | ADAPT | `CollectionRedirect`, `DashboardRedirect`, `AccountRedirect` are generic (`:3-31`). One product line: `:28` special-cases `/admin/callers` for the id deep link; rename to the ATELIER customers route. |
| `packages/payload/src/admin/console/Shell.tsx` | ADAPT | Console nav and shell; tabs reference callers/consent/mons (7 matches each). `:76` gates the Website tab on roles `ops`, `content`: map to ATELIER roles. |
| `packages/payload/src/admin/console/api.ts` | ADAPT | Typed console client; keep the request plumbing (`:8-86`), `createStaff`/`updateStaff`/`removeStaff` (`:157-171`), `exportAuditLog` (`:173`). Drop `reveal` (`:94`), Caller deletion (`:106-116`), consent (`:122-146`), `runIntegrityCheck` (`:148`). |
| `packages/payload/src/admin/console/auth-client.ts` | PORT | Better Auth React client with `passkeyClient()` at `${origin}/payload-api/auth` (`:11`). No product content. |
| `packages/payload/src/admin/console/caller-identity.ts` | LEAVE | Feeds the Callers view only (`Views.tsx:8`). Ten lines; ATELIER rewrites for customers if needed. |
| `packages/payload/src/admin/console/caller-identity.node-test.ts` | LEAVE | Tests the above. |
| `packages/payload/src/admin/console/codes.ts` | ADAPT | Console error codes. Drop consent codes `RESEND_LOCKED`, `NOT_PENDING`, `EMAIL_DISABLED`, `NOT_REVIEWABLE` and integrity `RUN_IN_PROGRESS` (`:10-14`). |
| `packages/payload/src/admin/console/consent-decision.ts` | LEAVE | Guardian consent decisions (39 "consent", 8 "guardian" matches). |
| `packages/payload/src/admin/console/copy.ts` | LEAVE | NYC-MON copy deck (Callers, Mons, eggs, guardian). ATELIER writes its own deck with the keys the ported views read (`consoleCopy.models`, `consoleCopy.errors` in `ModelsClient.tsx:19,68`). |
| `packages/payload/src/admin/console/features.ts` | LEAVE | Consent feature flags (`CONSENT_DECISIONS_ENABLED` etc., imported at `endpoints/consents.ts:11`). |
| `packages/payload/src/admin/console/guardian-consent.ts` | LEAVE | Guardian consent flow, birth year (14 matches). Named LEAVE in W4 (with `GuardianConsents`). |
| `packages/payload/src/admin/console/mon-models.ts` | ADAPT | `GET /v1/mon-models/glb/:species` 302 to the approved row's CDN object: keep the redirect wiring. Species mapping is Mon IP: `STEM_TO_DEX`, `dex-\d+` (`:25-27`), `collection: 'mon-models'` (`:30`). Becomes a `spatial-models` lookup by product id. |
| `packages/payload/src/admin/console/waitlist.ts` | LEAVE | NYC-MON waitlist (birth year 19 matches, SMS). |

##### `src/admin/console/__tests__/` (2)

| path | fate | reason |
|---|---|---|
| `packages/payload/src/admin/console/__tests__/modelUpload.test.ts` | ADAPT | Chunk plan and staged-upload token tests; imports `monModelFile.ts` and `storage/stagedUpload.ts`. Rename `MON_MODEL_*` identifiers. |
| `packages/payload/src/admin/console/__tests__/waitlist.test.ts` | LEAVE | Waitlist (`collections/Waitlist.ts`). |

##### `src/admin/console/endpoints/` (11)

| path | fate | reason |
|---|---|---|
| `packages/payload/src/admin/console/endpoints/audit.ts` | ADAPT | CSV export of `audit-events` (`exportAuditLog`); depends on `AUDIT_ACTIONS`/`AUDIT_TARGET_TYPES`, which change. |
| `packages/payload/src/admin/console/endpoints/callers.ts` | LEAVE | Caller deletion scheduling and sign-out-everywhere; deletion goes through the Mon sanctuary (`auth/deletion.ts`). |
| `packages/payload/src/admin/console/endpoints/consents.ts` | LEAVE | Guardian consent resend/decide/delete; imports `guardianConsentMail` (`:3`). |
| `packages/payload/src/admin/console/endpoints/errors.ts` | PORT | `ConsoleError` over Payload `APIError`. |
| `packages/payload/src/admin/console/endpoints/helpers.ts` | ADAPT | `readBody`, `withTransaction`, `idParam`, `readReasonCode` are wiring. `requireStaff` calls `hasConsoleAccess` from `auth/admin-allowlist.ts` (`:3`, `:25-27`): the admin allowlist is LEAVE, so remove that check. |
| `packages/payload/src/admin/console/endpoints/index.ts` | ADAPT | Route table. Keep staff (`:19-21`), audit export (`:22`), model staged uploads (`:23-26`). Drop reveal, callers, consents, integrity (`:11-18`). |
| `packages/payload/src/admin/console/endpoints/integrity.ts` | LEAVE | Egg/Mon integrity check over `mon-instances` (`:12`, `:31`, `:50`). |
| `packages/payload/src/admin/console/endpoints/models.ts` | ADAPT | Staged GLB upload (start/put chunk/complete/abort) to Bunny `_staging/`, token signed with `req.payload.secret` (`:24`, `:38`). Change `collection: 'mon-models'` (`:79-80`), `speciesId` key and the message "Pick a Mon form from the roster." (`:69`). |
| `packages/payload/src/admin/console/endpoints/reveal.ts` | LEAVE | Reveal targets are Mon/egg/consent records (`collection: 'mon-instances'` `:29`). The reusable pattern is in `collections/audit/reveal.ts`. |
| `packages/payload/src/admin/console/endpoints/staff.ts` | ADAPT | Create/update/remove staff with audit. Uses `STAFF_ROLES` (`:3`): swap to ATELIER roles. |

##### `src/admin/console/stores/` (14)

| path | fate | reason |
|---|---|---|
| `packages/payload/src/admin/console/stores/audit.ts` | PORT | One-line `createConsoleStore()`. |
| `packages/payload/src/admin/console/stores/base.ts` | PORT | Zustand store factory. |
| `packages/payload/src/admin/console/stores/callers.ts` | LEAVE | Callers view state. |
| `packages/payload/src/admin/console/stores/consent.ts` | LEAVE | Consent lanes. |
| `packages/payload/src/admin/console/stores/content.ts` | LEAVE | One-liner, but only the Mon roster Content view uses it (`Views.tsx:115-121` renders `allSpecies`, `starterBloodlines`, `eggs`). |
| `packages/payload/src/admin/console/stores/index.ts` | ADAPT | Barrel; drop `useCallersStore`, `useConsentStore`, `useContentStore`, `useMonsStore`, `useStillArtStore` (`:2-7`). |
| `packages/payload/src/admin/console/stores/models.ts` | ADAPT | Model form state (91 lines). "Mon model" comment (`:8`), keyed by `speciesId` (`:43`): becomes product id. |
| `packages/payload/src/admin/console/stores/mons.ts` | LEAVE | Mons/eggs tabs. |
| `packages/payload/src/admin/console/stores/overview.ts` | PORT | One-line store. |
| `packages/payload/src/admin/console/stores/settings.ts` | ADAPT | Add-staff form typed by `StaffRole` (`:1`). |
| `packages/payload/src/admin/console/stores/shell.ts` | ADAPT | `STORAGE_KEY = 'nycmon-console-appearance'` (`:4`): rename. |
| `packages/payload/src/admin/console/stores/signin.ts` | PORT | Sign-in form state. |
| `packages/payload/src/admin/console/stores/stillArt.ts` | LEAVE | `MonArt` still images. |
| `packages/payload/src/admin/console/stores/types.ts` | PORT | Store and appearance types. |

##### `src/admin/console/v1/` (15 source files) and `v1/__tests__/` (12)

| path | fate | reason |
|---|---|---|
| `packages/payload/src/admin/console/v1/adopt.ts` | LEAVE | Mon adoption (egg 96, care 55 matches). |
| `packages/payload/src/admin/console/v1/companion-memory-handler.ts` | LEAVE | Mon companion memory. |
| `packages/payload/src/admin/console/v1/companion-memory-schema.ts` | LEAVE | Same. |
| `packages/payload/src/admin/console/v1/companion-memory-store.ts` | LEAVE | Same. |
| `packages/payload/src/admin/console/v1/companion-memory.ts` | LEAVE | Same. |
| `packages/payload/src/admin/console/v1/cors.ts` | ADAPT | `withCors`/`preflight` are generic; only the doc comment names `/v1/mon-voice`, `/v1/mon-lingo` (`:1-5`). Port only if ATELIER has cookie-authenticated cross-origin `/v1` routes. |
| `packages/payload/src/admin/console/v1/game.ts` | LEAVE | Hatch, eggs, care: the Mon game API. |
| `packages/payload/src/admin/console/v1/idempotency.ts` | ADAPT | `Idempotency-Key` replay over `idempotency-records` (`:3`, `:12`): wiring for checkout/order mutations. Comments name `POST /v1/guardian-consents` and `callerId` (`:22-25`): rename to customer. |
| `packages/payload/src/admin/console/v1/judge-seed-cli.ts` | LEAVE | Hackathon judge accounts. |
| `packages/payload/src/admin/console/v1/judge-seed.ts` | LEAVE | Same; seeds eggs/Mons. |
| `packages/payload/src/admin/console/v1/mon-lingo-cache.ts` | LEAVE | Mon lingo. |
| `packages/payload/src/admin/console/v1/mon-lingo.ts` | LEAVE | Mon lingo. |
| `packages/payload/src/admin/console/v1/mon-voice.ts` | LEAVE | Mon voice (ElevenLabs). |
| `packages/payload/src/admin/console/v1/rate-limit.ts` | PORT | Fixed-window in-memory limiter; one "Caller id" comment word. |
| `packages/payload/src/admin/console/v1/service-caller.ts` | LEAVE | MCP/Alexa service key with 18+ birth-year rule (`:1-20`). |
| `packages/payload/src/admin/console/v1/__tests__/adopt.int.test.ts` | LEAVE | Tests adopt. |
| `packages/payload/src/admin/console/v1/__tests__/adopt.test.ts` | LEAVE | Tests adopt. |
| `packages/payload/src/admin/console/v1/__tests__/care-applied.test.ts` | LEAVE | Mon care. |
| `packages/payload/src/admin/console/v1/__tests__/companion-memory.pg.test.ts` | LEAVE | Companion memory. |
| `packages/payload/src/admin/console/v1/__tests__/companion-memory.test.ts` | LEAVE | Companion memory. |
| `packages/payload/src/admin/console/v1/__tests__/idempotency.test.ts` | ADAPT | Tests `runIdempotent`; fixtures use egg/Caller paths (egg 19, caller 21 matches). Rewrite fixtures on an order path. |
| `packages/payload/src/admin/console/v1/__tests__/judge-seed.test.ts` | LEAVE | Judge seed. |
| `packages/payload/src/admin/console/v1/__tests__/me-eggs.test.ts` | LEAVE | Eggs. |
| `packages/payload/src/admin/console/v1/__tests__/me-mons.test.ts` | LEAVE | Mons. |
| `packages/payload/src/admin/console/v1/__tests__/mon-lingo.int.test.ts` | LEAVE | Mon lingo. |
| `packages/payload/src/admin/console/v1/__tests__/mon-lingo.test.ts` | LEAVE | Mon lingo. |
| `packages/payload/src/admin/console/v1/__tests__/mon-voice.test.ts` | LEAVE | Mon voice. |

##### `src/admin/console/views/` (5)

| path | fate | reason |
|---|---|---|
| `packages/payload/src/admin/console/views/ModelsClient.tsx` | ADAPT | The 3D console's client view (upload, chunked upload, preview, edit). Changes: drop `StillArtPanel` (`:12`, `:139`, `:382`; MonArt is LEAVE); `speciesId`/`bySpecies` roster (`:25`, `:138`) becomes the product catalogue; `MonModelViewer` lazy import (`:16`) follows the spatial package rename; `checkMonModelFile`/`MON_MODEL_FILE_MESSAGES` (`:7`) renamed; copy via a new `consoleCopy.models`. |
| `packages/payload/src/admin/console/views/StillArtPanel.tsx` | LEAVE | `mon-art` stills (`checkMonArtFile` `:6`). |
| `packages/payload/src/admin/console/views/Views.tsx` | ADAPT | Keep `staffOnly` (`:37`), overview, models (`:128` reads `mon-models`, rename), audit (`:150`), settings. Drop Mons/Callers/Consent/Content reads (`mon-instances` `:62`, `:101`; `mon-art` `:129`; `allSpecies`, `eggs`, `starterBloodlines` from `@acme/content` `:5`). `hasConsoleAccess` import (`:3`) goes with the allowlist. |
| `packages/payload/src/admin/console/views/ViewsClient.tsx` | ADAPT | Keep Overview/Audit/Settings clients; drop `MonsViewClient`, `CallersViewClient`, `ConsentViewClient`, `ContentViewClient` (Mon/Egg columns `:125-126`). Uses `STAFF_ROLES` (`:12`). |
| `packages/payload/src/admin/console/views/modelUpload.ts` | ADAPT | `needsChunkedUpload`/`uploadModelInChunks` are generic; rename the `MON_MODEL_CHUNK_BYTES` import (`:4`, `:18`). |

##### `src/auth/` (24 source files) and `src/auth/__tests__/` (11)

| path | fate | reason |
|---|---|---|
| `packages/payload/src/auth/admin-allowlist.ts` | LEAVE | W4: admin allowlist (`ADMIN_ALLOWED_EMAILS`). Note: `Users.ts:3`, `endpoints/helpers.ts:3`, `views/Views.tsx:3`, `payload.config.ts:13` import it, so those ADAPT rows must remove the call. |
| `packages/payload/src/auth/age.ts` | LEAVE | W4: `parseBirthYear`, age gate. |
| `packages/payload/src/auth/amazon.ts` | LEAVE | W4: Login with Amazon plugin. |
| `packages/payload/src/auth/app-allowlist.ts` | LEAVE | W4: app allowlist (`APP_ALLOWED_EMAILS`). |
| `packages/payload/src/auth/deletion.ts` | LEAVE | Account deletion moves Mons/eggs to `SANCTUARY_CALLER_ID = 'sanctuary:santoro'` (`:12-16`); imports `MonInstances` (`:9`). `payload.config.ts:12` imports `deleteDueCallersTask`, `selfDeletionOptions`, so ATELIER needs its own deletion job; the `AUTH_ROWS` list (`:23-26`) is the reusable part. |
| `packages/payload/src/auth/email.ts` | PORT | Resend sender `createAuthMailer` (`:21-39`); no product copy. |
| `packages/payload/src/auth/env.ts` | ADAPT | Keep `clean`/`list`, Google/Apple, Resend, `BETTER_AUTH_*`, `NEXT_PUBLIC_SITE_URL`. Drop SMS (`:32-42`, `:65-70`, `:134`, `:141-149`), Amazon (`:132`), allowlists (`:47-63`, `:136-137`, `:151-152`). `OWNER_EMAIL` (`:48`) is a personal address hard-coded as the allowlist default: must not be copied. `DEFAULT_DEVICE_CLIENT_IDS` (`:45`) are `nyc-mon-quest`/`-visionos`/`-tablet`. |
| `packages/payload/src/auth/oauth/LinkPages.tsx` | LEAVE | Alexa+ account-linking pages (amazon 21, birth 11). |
| `packages/payload/src/auth/oauth/adult.ts` | LEAVE | 18+ birth-year rule for Alexa. |
| `packages/payload/src/auth/oauth/clients.ts` | LEAVE | Alexa and sim OAuth clients. |
| `packages/payload/src/auth/oauth/config.ts` | LEAVE | `readOAuthConfig` (Alexa 41 matches). Note: `options.ts:25`, `:57`, `:142` use it for CORS origins; ADAPT of options.ts drops it. |
| `packages/payload/src/auth/oauth/guards.ts` | LEAVE | `@better-auth/oauth-provider` guards. |
| `packages/payload/src/auth/oauth/link-form.ts` | LEAVE | Linking form, birth year. |
| `packages/payload/src/auth/oauth/link-page-headers.ts` | LEAVE | Linking page headers. |
| `packages/payload/src/auth/oauth/link-store.ts` | LEAVE | Linking state, birth year/consent. |
| `packages/payload/src/auth/oauth/pages.ts` | LEAVE | Linking page data. |
| `packages/payload/src/auth/oauth/plugins.ts` | LEAVE | `@better-auth/oauth-provider` plus `jwt({ jwks: { keyPairConfig: { alg: 'EdDSA', crv: 'Ed25519' } } })` (`:43-47`); the only `jwt`/`jwks` user in the repo. |
| `packages/payload/src/auth/oauth/routes.ts` | LEAVE | Exports for the linking routes. |
| `packages/payload/src/auth/oauth/__tests__/link-form.test.ts` | LEAVE | Tests the Alexa linking form (birth year 13, alexa 6 matches). |
| `packages/payload/src/auth/oauth/__tests__/provider.test.ts` | LEAVE | Tests the Alexa OAuth provider (alexa 106 matches). |
| `packages/payload/src/auth/options.ts` | ADAPT | Detail in section 1.1a below. |
| `packages/payload/src/auth/phone.ts` | LEAVE | W4: phone gate. |
| `packages/payload/src/auth/plugins/account-merge.ts` | LEAVE | Joins two Caller accounts and moves eggs/Mons (`:1-7`); added at `payload.config.ts:124`. |
| `packages/payload/src/auth/plugins/fresh.ts` | PORT | `assertFreshSession` 10-minute window (`:8`, `:22`); generic. |
| `packages/payload/src/auth/plugins/handoff.ts` | LEAVE | Phone-to-tablet session handoff (DECISIONS #20, `:1`). Not on the port list; the mechanism is product-neutral if ATELIER wants it later. |
| `packages/payload/src/auth/plugins/merge-rules.ts` | LEAVE | Merge eligibility by birth year and consent. |
| `packages/payload/src/auth/sms-quota.ts` | LEAVE | W4. |
| `packages/payload/src/auth/sms.ts` | LEAVE | W4: SNS/console SMS senders. |
| `packages/payload/src/auth/social-age.ts` | LEAVE | W4: birth year for Apple/Google sign-up. |
| `packages/payload/src/auth/surface.ts` | ADAPT | Session surface label. `SURFACES` include `quest`, `vision-pro` (`:6`); header `x-nycmon-surface` (`:12`); client ids `nyc-mon-*` (`:19-23`). Rename header and list. |
| `packages/payload/src/auth/templates.ts` | ADAPT | Keep `escapeHtml`, the HTML layout, `verifyEmailMail`, `resetPasswordMail`, `changeEmailMail`, `twoFactorCodeMail`, `signInMethodAdded/RemovedMail`, `newSurfaceMail` (`:181-262`). All copy is NYC-MON ("NYC-MON" subjects, "Your Mon is the same one on every screen" `:260`), `SITE_URL = 'https://nyc-mon.city'` (`:45`), wordmark `:145`, footer `:167`. Drop `accountsMergedMail` (`:267`), `guardianConsentMail` (`:291-302`), waitlist mail. |
| `packages/payload/src/auth/username.ts` | ADAPT | `isValidUsername` is generic; the 6-digit cap is justified by COPPA (`:11-12`) and comments reference Callers and Mons (`:1-3`). Keep only if ATELIER enables the username plugin. |
| `packages/payload/src/auth/__tests__/admin-allowlist.test.ts` | LEAVE | Allowlist. |
| `packages/payload/src/auth/__tests__/amazon.test.ts` | LEAVE | Amazon. |
| `packages/payload/src/auth/__tests__/app-allowlist.test.ts` | LEAVE | Allowlist. |
| `packages/payload/src/auth/__tests__/deletion-release.test.ts` | LEAVE | Sanctuary release (`:3-4`). |
| `packages/payload/src/auth/__tests__/deletion.test.ts` | LEAVE | `deletion.ts`. |
| `packages/payload/src/auth/__tests__/merge-deletion.int.test.ts` | LEAVE | Merge, Mons. |
| `packages/payload/src/auth/__tests__/merge-rules.test.ts` | LEAVE | Birth-year merge rules. |
| `packages/payload/src/auth/__tests__/phone.test.ts` | LEAVE | Phone gate. |
| `packages/payload/src/auth/__tests__/senders.test.ts` | LEAVE | Imports `sms.ts`, `sms-quota.ts` (`:3-4`). It also tests `username.ts` and `templates.ts` (`:5`, `:18`); ATELIER writes new tests for the adapted templates. |
| `packages/payload/src/auth/__tests__/sign-up-birth-year.test.ts` | LEAVE | Age gate. |
| `packages/payload/src/auth/__tests__/social-age.test.ts` | LEAVE | Age gate. |

##### 1.1a What changes in `auth/options.ts`

Keep (wiring):

- Mount constants `PAYLOAD_API_ROUTE = '/payload-api'` (`:49`), `AUTH_BASE_PATH = '/auth'` (`:50`), `basePath` (`:267`).
- `sendMail`, `runInBackground` with `waitUntil` (`:53`, `:71-82`), `sendNotice` (`:85-92`).
- Google/Apple `socialProviders` (`:94-113`), `PAYLOAD_ORIGINS` (`:129-136`).
- `passkey` (`:200-204`), `twoFactor` with email OTP only (`:205-226`), `bearer` (`:253`).
- `emailAndPassword`, `emailVerification`, `changeEmail` (`:328-385`), `rateLimit` (`:303-314`), `account.accountLinking` (`:346-358`), session `surface` field (`:340-345`), session/account database hooks (`:532-578`) minus the allowlist block.

Remove (W4 or product):

- `isConsentRequired` from `@acme/core/sim` (`:6`); `parseBirthYear` (`:16`); `amazonOAuthPlugin` (`:17`, `:193-197`, `:254`).
- App allowlist (`:18-19`, `:486-492`, `:535-543`); phone/SMS (`:22`, `:34-35`, `:148-153`, `:166-190`, `:232-246`, `:391-431`).
- `alexaOAuthPlugins` and `readOAuthConfig` (`:25-26`, `:57`, `:142`, `:255`); social-age (`:27-33`, `:455-469`).
- Birth year/consent/`activeMonInstanceId` additional fields (`:322-326`); the `/sign-up/email` birth-year check (`:432-454`); the user-create age gate (`:493-528`).
- `disabledPaths` for phone and `oauth2` (`:287-297`).
- `NATIVE_APP_ORIGIN = 'nycmon://'` (`:122`); `appName`/`rpName`/`issuer` `'NYC-MON'` (`:202`, `:206`, `:265`).

Decide (on neither list): `deviceAuthorization` (`:247-252`), `oneTimeToken` + `handoff` (`:256-261`), `username` (`:227-231`).

##### `src/collections/` (26 source files) and `src/collections/__tests__/` (9)

| path | fate | reason |
|---|---|---|
| `packages/payload/src/collections/AuditEvents.ts` | PORT | Append-only audit log: `guardAuditEvent` refuses non-create (`:28-43`), `nobody` writes (`:62-67`), `refuseDelete` (`:70`). Product-neutral; the codes it reads change in `audit/codes.ts`. Imports `IdSchema` from `./core.ts` (`:4`), see `core.ts` row. |
| `packages/payload/src/collections/CareStates.ts` | LEAVE | Mon care meters. |
| `packages/payload/src/collections/Eggs.ts` | LEAVE | Mon eggs. |
| `packages/payload/src/collections/GuardianConsents.ts` | LEAVE | W4. |
| `packages/payload/src/collections/IdempotencyRecords.ts` | PORT | `idempotency-records`, access `nobody`, `versions: false`, text body for byte-identical replay (`:16-40`). |
| `packages/payload/src/collections/IntegrityRuns.ts` | LEAVE | Egg/Mon integrity runs. |
| `packages/payload/src/collections/LanguageLexicon.ts` | LEAVE | Mon lingo/babble, canon. |
| `packages/payload/src/collections/Media.ts` | PORT | Bunny hooks (`:24-26`), `disableLocalStorage` (`:17`), `bunnyUrl` write-locked (`:29-34`). Stock views redirect to `/admin/overview` (`:10-11`). |
| `packages/payload/src/collections/MonArt.ts` | LEAVE | Mon still art. |
| `packages/payload/src/collections/MonInstances.ts` | LEAVE | Every Mon collection is W4 LEAVE. |
| `packages/payload/src/collections/MonModels.ts` | ADAPT | Becomes `spatial-models`. Change slug `'mon-models'` and labels (`:61-62`); the `speciesId` select over `allSpecies` from `@acme/content` (`:3`, `:19`, `:30-35`, `:93-104`) becomes a product relationship; `stage`/`bloodlineId` (`:105-106`) go; filename prefix `'mon'` (`:51`); error "Pick a Mon form from the roster." (`:31`); redirect target `/admin/models` (`:69-70`); roles `ops`, `content` (`:77-79`). Keep `inspectUpload` with `readGlb` (`:29-58`), Bunny hooks (`:86-91`), `status` review gate (`:107-114`), `scale`/`position`/`rotation` (`:117-126`), `animations` (`:127-136`), `credit` (`:141-149`). |
| `packages/payload/src/collections/Users.ts` | ADAPT | Keep `betterAuthStrategy()` with `disableLocalStrategy` (`:50-53`), Better Auth fields (`:76-79`), `twoFactorEnabled` (`:104`), `role` select (`:80-86`), `opsOrSelf`/`isOps` (`:18-27`). Remove `birthYear` (`:87`), `consentStatus` (`:88-95`), `phoneConsentAt` (`:96-102`), `twoFactorOtpChannel` SMS (`:105-111`), `phoneNumber*` (`:113-114`), `activeMonInstanceId` (`:118-124`), `hasConsoleAccess` (`:3`, `:37-42`), `/admin/callers` redirect (`:60-61`). Roles become customer/sales-rep/designer/merchandiser/ops/admin. `username`/`displayUsername` (`:116-117`) only if the username plugin stays. Deletion fields (`:125-147`) depend on ATELIER's deletion design. |
| `packages/payload/src/collections/Waitlist.ts` | LEAVE | NYC-MON waitlist. |
| `packages/payload/src/collections/access/roles.ts` | ADAPT | Keep `readStaffRole`, `readStaffId`, `hasStaffRole`, `staffRoles`, `nobody`, `nobodyField` (`:22-56`). `STAFF_ROLES = ['ops', 'support', 'consent', 'content']` (`:10`) cites `docs/canon/DECISIONS.md` (`:6`): replace with ATELIER's staff roles (sales-rep, designer, merchandiser, ops, admin; `customer` is the non-staff value, like NYC-MON's `user`). |
| `packages/payload/src/collections/audit/codes.ts` | ADAPT | Keep the shape. Drop `consent.*`, `egg.*`, `mon.*`, `integrity.check_run` actions (`:12-16`, `:17`, `:23-28`); `caller.*` becomes customer; target types `consent`, `mon`, `egg`, `integrity` (`:59`) go; reason codes `parent_request`, `parent_withdrew` (`:66`, `:70`) go. |
| `packages/payload/src/collections/audit/reveal.ts` | ADAPT | Generic reveal-and-log field access (`revealOnly` `:41`, `auditReveal` `:60`). Rename `REVEAL_CONTEXT_KEY = 'nycmonReveal'` (`:18`). |
| `packages/payload/src/collections/audit/writeAuditEvent.ts` | ADAPT | `writeAuditEvent` in the caller's transaction (`:52`). Rename `'nycmonAuditReason'` (`:10`) and the `'caller'` actor role (`:28-31` area). |
| `packages/payload/src/collections/core.ts` | ADAPT | Re-exports Mon/egg/consent schemas from `@acme/core` (`:2-12`). Only `IdSchema` is needed by a ported file (`AuditEvents.ts:4`); ATELIER defines its own id schema. |
| `packages/payload/src/collections/errors.ts` | ADAPT | `RecordError` is generic (`:29-36`). Drop `MON_ID_MISMATCH`, `EGG_NOT_FOUND`, `MON_NOT_FOUND` (`:13-15`, `:23-25`). |
| `packages/payload/src/collections/glb.ts` | PORT | `readGlb` (`:60`): GLB container check, clips, morph targets, height. One comment says "a real Mon has a handful" (`:7`); edit the word. |
| `packages/payload/src/collections/guards.ts` | PORT | `parseRecord`, `mergeWrite`, `assertUnchanged`, `refuseDelete`, `asRecord` (`:15-62`). |
| `packages/payload/src/collections/monArtFile.ts` | LEAVE | MonArt. |
| `packages/payload/src/collections/monArtRevalidate.ts` | LEAVE | MonArt. |
| `packages/payload/src/collections/monModelFile.ts` | ADAPT | Rename `MON_MODEL_MAX_BYTES` (25 MB, `:6`), `MON_MODEL_CHUNK_BYTES` (4 MB, `:13`), `checkMonModelFile`, `MON_MODEL_FILE_MESSAGES`. Logic is generic. Rename the file to `spatialModelFile.ts`. |
| `packages/payload/src/collections/monModelOptions.ts` | ADAPT | `MON_ANIMATION_ROLES = ['idle', 'asleep', 'feed', 'rest', 'wake', 'play', 'hatch', 'evolve']` (`:5`) is Mon behaviour; ATELIER defines furniture roles. `MON_MODEL_LICENSES` (`:6`) keeps its values under a new name. |
| `packages/payload/src/collections/__tests__/access.test.ts` | ADAPT | Staff-role parsing cases (`:1-12` imports) are wiring; imports `CareStates`, `Eggs`, `GuardianConsents`, `IntegrityRuns`, `MonInstances` (`:6-11`) go. |
| `packages/payload/src/collections/__tests__/babble-validate.test.ts` | LEAVE | Babble lexicon. |
| `packages/payload/src/collections/__tests__/db.int.test.ts` | LEAVE | Egg/Mon database integration. |
| `packages/payload/src/collections/__tests__/helpers.ts` | ADAPT | `fakeReq`, `staff`, `anyCollection` helpers (used at `access.test.ts:12`) are wiring; egg fixtures (egg 27 matches) go. |
| `packages/payload/src/collections/__tests__/hooks.test.ts` | LEAVE | Eggs and Mons (Laws 5, 6, 8). The audit append-only cases inside it are rewritten against ATELIER collections. |
| `packages/payload/src/collections/__tests__/media.test.ts` | ADAPT | Bunny URL projection tests (`storage/bunnyMedia.ts`); fixture names carry `mon-` (5 matches). |
| `packages/payload/src/collections/__tests__/monArt.test.ts` | LEAVE | MonArt. |
| `packages/payload/src/collections/__tests__/monModelFile.test.ts` | ADAPT | Rename imports. |
| `packages/payload/src/collections/__tests__/monModels.test.ts` | ADAPT | `readGlb` tests; drop the `@acme/content` import. |

##### `src/globals/`, `src/migrations/`, generated types, config (25)

| path | fate | reason |
|---|---|---|
| `packages/payload/src/globals/MonVoices.ts` | LEAVE | Mon voice casting global. |
| `packages/payload/src/migrations/*.ts` and `*.json` (21 files: `20261004_213700`, `_waitlist`, `_alexa_oauth`, `_mon_models`, `_mon_gender`, `_companion_memory` (ts only), `_mon_lingo`, `_mon_lingo_seed` (ts only), `_mon_babble_seed` (ts only), `_schema_rels_sync`, `_website_editor`, `_mon_art`) | LEAVE | Generated against NYC-MON's schema: the first migration creates `guardian_consents`, `eggs`, `mon_instances`, `care_states`, `integrity_runs`; `_alexa_oauth` creates `jwks` and `oauth_*`. ATELIER generates a fresh baseline from its own config. |
| `packages/payload/src/migrations/index.ts` | LEAVE | Generated list of the above. |
| `packages/payload/src/payload-types.ts` | LEAVE | Generated (3196 lines) from NYC-MON's config. Regenerated by `payload build` / dev. |
| `packages/payload/src/payload.config.ts` | ADAPT | Keep: `betterAuthCollections` (`:92-103`), `createBetterAuthPlugin` with `betterAuth({ ...betterAuthOptions, database: payloadAdapter({ payloadClient: payload }) })` (`:104-140`), `routes.api` (`:59-61`), `db` block (`:144-154`), Bunny production guard (`:39-47`), `importMap` into admin-vite (`:53-57`), CORS/CSRF (`:159-177`), `secret`, `typescript`. Remove: Mon/consent/egg/waitlist collections and `MonVoices` (`:24-34`, `:63-65`), `accountMerge` (`:124`), `selfDeletionOptions`/`deleteDueCallersTask` (`:12`, `:127`, `:157`), allowlist gates (`:13-14`, `:130-136`), `x-nycmon-forward-secret` header (`:174`). `firstUserAdmin` uses `adminRole: 'ops'` (`:102`). `mcpPlugin` (`:70-89`) is scoped to `mon-models` with NYC-MON copy (`:77`, `:85`): decide. `NYCMON_SITE_EDITOR` flag (`:142`): rename. |

##### `src/site-content/` (10) and `src/storage/` (2)

| path | fate | reason |
|---|---|---|
| `packages/payload/src/site-content/PreviewButton.tsx` | ADAPT | Draft preview link; class `nycmon-preview-link` (`:7`, `:13`). |
| `packages/payload/src/site-content/RowLabels.tsx` | PORT | Row labels; no product content. |
| `packages/payload/src/site-content/import-home.mjs` | LEAVE | Imports the NYC-MON homepage into `site-pages`; gated on `NYCMON_SITE_EDITOR` (`:57`). |
| `packages/payload/src/site-content/import-site.mjs` | ADAPT | Generic bounded image importer (`:5-34`) with dry-run default (`:62`); rename the `NYCMON_SITE_EDITOR` gate (`:66`). |
| `packages/payload/src/site-content/media-usage.ts` | ADAPT | Media placement guard over `site-pages`; rename context key `'nycMonWebsiteMediaSnapshots'` (`:7`). Imports `@acme/content/site-content` (`:4`). |
| `packages/payload/src/site-content/plugin.ts` | PORT | `siteContentPlugin`: adds `site-pages`, preview endpoints, media guards (`:1-34`). |
| `packages/payload/src/site-content/preview.ts` | PORT | Signed draft preview, staff only, `SITE_PREVIEW_SECRET` (`:8`, `:24`). Imports `@acme/content/site-preview` (`:2`), which must come along. |
| `packages/payload/src/site-content/schema.ts` | ADAPT | `site-pages` blocks. Admin descriptions list NYC-MON routes `/story`, `/city`, `/mons` (`:79`) and homepage sections `starters`, `care`, `hatch`, `waitlist` (`:89`). |
| `packages/payload/src/site-content/seed-browser-fixture.mjs` | ADAPT | Disposable test fixture; signs up with `birthYear: 1990` (`:9`): remove when the age gate goes. |
| `packages/payload/src/site-content/verify-editor.mjs` | ADAPT | Editor verification; sets `NYCMON_SITE_EDITOR` (`:7`). |
| `packages/payload/src/storage/bunnyMedia.ts` | PORT | Bunny Storage HTTP upload/delete/get, CDN URL projection, production guard (`:18-23`). Comment says "NYC-Mon" (`:251`). |
| `packages/payload/src/storage/stagedUpload.ts` | ADAPT | HMAC-signed staged upload token (`:34-48`). `STAGING_ROOT = '_staging/mon-models'` (`:20`) and the `monModelFile.ts` import (`:15`) are renamed. |

#### 1.2 `packages/auth` (13 tracked files)

| path | fate | reason |
|---|---|---|
| `packages/auth/eslint.config.mjs` | PORT | Base config. |
| `packages/auth/index.ts` | PORT | Barrel (`:1-8`). |
| `packages/auth/package.json` | PORT | `@acme/auth`; deps `better-auth`, `@better-auth/passkey`, `zod`, `@acme/core` (`:17-20`). The `@acme/core` dependency is not imported by any source file read here (checked `createAuth.ts:1-9`); NOT VERIFIED for the test file, so check before dropping it. |
| `packages/auth/src/AuthError.ts` | ADAPT | Generic class; the doc example names `GUARDIAN_CONSENT_REQUIRED` (`:3`). |
| `packages/auth/src/AuthResult.ts` | PORT | `{ ok: true } \| { ok: false; error }` (`:8`). |
| `packages/auth/src/LinkedAccount.ts` | ADAPT | Comment lists provider `amazon` (`:6`). |
| `packages/auth/src/SignInRequest.ts` | ADAPT | `SocialProvider` includes `'amazon'` (`:2`); `birthYear` on social and id-token requests (`:11-14`, `:26`, `:38`). |
| `packages/auth/src/SignUpRequest.ts` | ADAPT | Required `birthYear` from the age gate (`:2-4`, `:10`). |
| `packages/auth/src/createAuth.test.ts` | ADAPT | Birth year (9 matches) and `mon-` fixtures. |
| `packages/auth/src/createAuth.ts` | ADAPT | Keep `createAuthClient` with `passkeyClient` at `${baseURL}/payload-api/auth` (`:18-29`). Remove `inferAdditionalFields({ user: { birthYear } })` (`:24-27`), `birthYearData` (`:36-38`) and the `APP_SURFACE` allowlist marker (`:54`). |
| `packages/auth/src/paths.ts` | ADAPT | `AUTH_BASE_PATH = '/payload-api/auth'` (`:6`) stays. `APP_ORIGIN = 'nycmon://'` (`:16`), `SURFACE_HEADER = 'x-nycmon-surface'` (`:25`) get renamed; `APP_SURFACE` (`:32`) exists for the app allowlist and goes. |
| `packages/auth/src/toAuthResult.ts` | PORT | `toAuthResult` (`:13-20`). |
| `packages/auth/tsconfig.json` | PORT | Shared config. |

#### 1.3 `apps/admin-vite` (51 tracked files)

| path | fate | reason |
|---|---|---|
| `apps/admin-vite/.gitignore` | PORT | `.vercel`, `.output`, `.tanstack`, `dist`. |
| `apps/admin-vite/console-scope.postcss.mjs` | ADAPT | Scopes the console sheet to `.nycmon-console` (`:1-12`; 9 `mon-` matches); rename the class. |
| `apps/admin-vite/console-scope.test.mjs` | ADAPT | Same class rename. |
| `apps/admin-vite/editor-theme.test.mjs` | ADAPT | Ties `src/editor.css` literals to `packages/theme/tokens.ts` (`:1-4`); follows ATELIER tokens. |
| `apps/admin-vite/eslint.config.mjs` | PORT | Ignores `public/viro/**`, `public/basis/**` (`:20`). |
| `apps/admin-vite/package.json` | PORT | `@payloadcms/tanstack-start`, `@payloadcms/db-postgres`, `pg`, `sharp`, `better-auth`, plugin as direct deps (needed by Nitro, ADR 0003 `:48`); `payload:*` scripts (`:13-17`). |
| `apps/admin-vite/postcss.config.mjs` | PORT | 11 lines. |
| `apps/admin-vite/public/basis/basis_transcoder.js` | PORT | KTX2 transcoder, vendor binary; consumed by `packages/ui/three/ktx2.ts:37` (`setTranscoderPath('/basis/')`). Port only if ATELIER keeps KTX2 textures. |
| `apps/admin-vite/public/basis/basis_transcoder.wasm` | PORT | Same. |
| `apps/admin-vite/public/viro/slam/package.json` | PORT | `@reactvision/viro-web-renderer` tracking engine (tinyvio), loaded by the model viewer (`vite.config.ts:146-152`). |
| `apps/admin-vite/public/viro/slam/tinyvio-slam.js` | PORT | Same. |
| `apps/admin-vite/public/viro/slam/tinyvio-slam.wasm` | PORT | Same. |
| `apps/admin-vite/public/viro/wasm/THIRD-PARTY-LICENSES.md` | PORT | License notices for the binaries (`:1-5`); must travel with them. |
| `apps/admin-vite/public/viro/wasm/viro-web.data` | PORT | Viro web renderer data; `MonModelViewer` defaults `assetBaseUrl = '/viro/wasm/'` (`packages/spatial/MonModelViewer.tsx:239`). |
| `apps/admin-vite/public/viro/wasm/viro-web.js` | PORT | Same. |
| `apps/admin-vite/public/viro/wasm/viro-web.wasm` | PORT | Same. |
| `apps/admin-vite/src/console-route-error.tsx` | ADAPT | Admin error boundary with manual retry (`:1-10`); class `nycmon-console` (`:36`). |
| `apps/admin-vite/src/console.css` | ADAPT | Console sheet; `.nycmon-console` (`:3-5`), comment names `admin.nyc-mon.city` (`:30`). |
| `apps/admin-vite/src/editor.css` | ADAPT | Payload theme override (678 lines); `.nycmon-*` classes (`:566`, `:650`, `:653`), NYC-MON palette ("canon" note `:74`). |
| `apps/admin-vite/src/oauth-link.functions.ts` | LEAVE | Alexa+ linking server function (`:1-6`). |
| `apps/admin-vite/src/rn-globals.ts` | PORT | `requestAnimationFrame` shim for SSR. |
| `apps/admin-vite/src/routeTree.gen.ts` | ADAPT | Generated by TanStack Router (egg 77, guardian 48 matches); regenerates from ATELIER's routes. |
| `apps/admin-vite/src/router.tsx` | PORT | `getRouter` (`:13-18`). |
| `apps/admin-vite/src/routes/[.]well-known/oauth-authorization-server.ts` | LEAVE | OAuth AS metadata for Alexa. |
| `apps/admin-vite/src/routes/__root.tsx` | PORT | `withPayloadRoot(FallbackDocument)` (`:16-19`). |
| `apps/admin-vite/src/routes/_payload.tsx` | ADAPT | `payloadLayoutRoute` (`:27-36`); CSS comment names `.nycmon-console` (`:19`). |
| `apps/admin-vite/src/routes/_payload/admin.$.tsx` | PORT | `payloadAdminSplatRoute` (`:14-21`). |
| `apps/admin-vite/src/routes/_payload/admin.index.tsx` | PORT | `/admin` index route. |
| `apps/admin-vite/src/routes/_payload/importMap.js` | ADAPT | Generated by `payload generate:importmap`; lists Mons/Consent/Callers views. Regenerates. |
| `apps/admin-vite/src/routes/_payload/payload-api.$.ts` | PORT | The `/payload-api/*` mount: `handleEndpoints({ config, request })` (`:39-54`), private cache headers (`:34-37`), route `/_payload/payload-api/$` (`:56`). One "NYC-MON" word in a comment (`:16`). |
| `apps/admin-vite/src/routes/_payload/server.functions.ts` | PORT | `loadAdminPageRSC`, `getLayoutDataFn`, `serverFunctionHandler` via `@payloadcms/tanstack-start/client` (`:1-30`). |
| `apps/admin-vite/src/routes/guardian-consent/$id.ts` | LEAVE | Guardian consent link. |
| `apps/admin-vite/src/routes/index.tsx` | PORT | `/` 307 to `/admin` (`:11-19`). |
| `apps/admin-vite/src/routes/oauth/consent.tsx` | LEAVE | Alexa linking. |
| `apps/admin-vite/src/routes/oauth/refused.tsx` | LEAVE | Alexa linking. |
| `apps/admin-vite/src/routes/oauth/sign-in.tsx` | LEAVE | Alexa linking. |
| `apps/admin-vite/src/routes/v1/eggs.ts` | LEAVE | Eggs. |
| `apps/admin-vite/src/routes/v1/eggs/$id/hatch.ts` | LEAVE | Hatch. |
| `apps/admin-vite/src/routes/v1/guardian-consents.ts` | LEAVE | Guardian consent. |
| `apps/admin-vite/src/routes/v1/me/companion-memory.ts` | LEAVE | Companion memory. |
| `apps/admin-vite/src/routes/v1/me/eggs.ts` | LEAVE | Eggs. |
| `apps/admin-vite/src/routes/v1/me/mons.ts` | LEAVE | Mons. |
| `apps/admin-vite/src/routes/v1/mon-lingo.ts` | LEAVE | Mon lingo. |
| `apps/admin-vite/src/routes/v1/mon-models/glb/$species.ts` | ADAPT | Calls `handleMonModelGlb` (`:1`, `:9`); becomes `/v1/spatial-models/glb/$product`. |
| `apps/admin-vite/src/routes/v1/mon-voice.ts` | LEAVE | Mon voice. |
| `apps/admin-vite/src/routes/v1/mons/$id/care.ts` | LEAVE | Mon care. |
| `apps/admin-vite/src/routes/v1/mons/adopt.ts` | LEAVE | Adoption. |
| `apps/admin-vite/src/routes/v1/waitlist.ts` | LEAVE | Waitlist. |
| `apps/admin-vite/tsconfig.json` | PORT | 14 lines. |
| `apps/admin-vite/vercel.json` | PORT | Runs `pnpm --filter @acme/payload migrate` when `DATABASE_URL` is set, then builds (`:4`). Package filter name may change. |
| `apps/admin-vite/vite.config.ts` | ADAPT | `withPayload` + `rsc` + `tanstackStart` + `nitro({ preset: 'vercel' })` (`:160-180`) and the Viro JSX transform (`:146-158`) are wiring. Plugin name `'nyc-mon:viro-web-jsx'` (`:153`). `kitSsrNoExternal` (`:121`, `:226`) lists client kit packages; prune to what ATELIER installs. |

#### 1.4 `patches/` (10 tracked files at local HEAD)

| path | fate | reason |
|---|---|---|
| `patches/@better-auth__core@1.7.28.patch` | PORT | `isAPIError` in `dist/utils/is-api-error.mjs`: a name match counts only with a numeric `statusCode`, so Payload's `APIError` is not rendered as Better Auth's (which answered `200 <status>` with an empty body). |
| `patches/@delmaredigital__payload-better-auth@0.40.0-next.0.patch` | PORT | Two adapter fixes in `dist/adapter/index.js`: (1) `withPayloadErrorTranslation` rethrows a Payload `APIError` as a plain `Error` so better-call answers a real 500; (2) the JWKS double-s slug fix, which tests the schema key from `getDefaultModelName(model)` instead of the resolved name, so `jwkss` becomes `jwks`. |
| `patches/@reactvision__react-viro.patch` | ADAPT | Android Gradle changes only (`android/react_viro/build.gradle`, `android/viro_renderer/build.gradle`, `consumer-rules.pro`) for the vendored `@reactvision/react-viro` fork. Needed only if ATELIER builds Android with the same vendored tarball; NOT VERIFIED whether universal-spatial-starter does. |
| `patches/better-call@1.4.6.patch` | PORT | Same `isAPIError` narrowing in `dist/utils.{cjs,mjs}`, and `toResponse` unwraps a `{ headers, response: <Response> }` envelope instead of JSON-stringifying it (`dist/to-response.{mjs,cjs}`). |
| `patches/metro-runtime@0.87.1.patch` | LEAVE | `HMRClient.js` calls `__workletsModuleProxy.propagateModuleUpdate` (worklets Bundle Mode); mobile toolchain, added in spike commit `9f780a85`. Not backend wiring. |
| `patches/metro@0.87.1.patch` | LEAVE | `DependencyGraph.js` workaround for worklets Bundle Mode files written after the crawl. Mobile toolchain. |
| `patches/react-native-graph@1.4.0.patch` | LEAVE | Skia v3 `SkPathBuilder` port. Client UI dependency. |
| `patches/react-native-nitro-fetch@1.11.0.patch` | LEAVE | Web `blob` override for Turbopack. Client dependency. |
| `patches/react-native-skia@3.12.0.patch` | LEAVE | `SkiaView.web` frees recordings under hidden `<Activity>`. Client dependency. |
| `patches/three@0.187.0.patch` | LEAVE | `SunShadowNode`, `three.webgpu` batch/instancing fixes. Client renderer. Carry over only if ATELIER pins three 0.187.0 and hits the same bug. |

#### 1.5 ADRs

| path | fate | reason |
|---|---|---|
| `docs/adr/0001-auth-and-identity.md` | ADAPT | Keep "How the plugin fits" (`:32`), "Providers" (`:40-51`), "`@acme/auth`" (`:53-55`), "Compatibility gate" (`:57`), "Email and the verification lockout guard" (`:112`). Drop "The §1.4 contract on top" with hatch/eggs/Mons (`:74-100`) and "Age and consent (§1.5)" with COPPA (`:102-111`). Version facts are stale: it records better-auth 1.7.7 (`:51`) and canary.37 (`:24`). |
| `docs/adr/0003-admin-app-split.md` | ADAPT | Mount design (`:37`), pnpm-isolated direct deps (`:48`), `waitUntil` (`:50`), verified `/payload-api/auth/ok` (`:72`) are the reusable record. MoyoLearn measurements (`:13`, `:58`, `:63`) and the `/mons` note (`:35`) are NYC-MON context. |
| `docs/adr/0005-neon-and-bunny-media.md` | ADAPT | **This is the 0005 meant**: the prompt asks for Neon and Bunny, and this file's decision line is "Neon Postgres is the production database; Bunny Storage + Bunny CDN is the production media path" (`:5`). Keep the media contract (`:37-57`) and admin media behaviour (`:68-74`). The plugin list justifying self-managed Better Auth (`:24`) names phone verification, account merge and guardian-consent enforcement; rewrite for ATELIER's list. |
| `docs/adr/0005-alexa-mcp-transport.md` | LEAVE | Not the one meant. Its subject is "Streamable HTTP MCP is the only Alexa+ integration surface" (`:1`), code `packages/mcp-server` (`:8`). Alexa is excluded by Law 11. Two files share the number 0005. |

### 2. Pins in `pnpm-workspace.yaml`

#### 2.1 Local HEAD `718994d8` (catalog section starts at `:117`)

| package | pin | line |
|---|---|---|
| `@delmaredigital/payload-better-auth` | `0.40.0-next.0` | `pnpm-workspace.yaml:266` |
| `better-auth` | `1.7.28` | `pnpm-workspace.yaml:267` |
| `@better-auth/passkey` | `1.7.28` | `pnpm-workspace.yaml:268` |
| `@better-auth/oauth-provider` | `1.7.28` (LEAVE) | `pnpm-workspace.yaml:270` |
| `payload` | `4.0.0-beta.6` | `pnpm-workspace.yaml:278` |
| `@payloadcms/db-postgres` | `4.0.0-beta.6` | `pnpm-workspace.yaml:279` |
| `@payloadcms/next` | `4.0.0-beta.6` | `pnpm-workspace.yaml:280` |
| `@payloadcms/ui` | `4.0.0-beta.6` | `pnpm-workspace.yaml:281` |
| `@payloadcms/plugin-mcp` | `4.0.0-beta.6` | `pnpm-workspace.yaml:283` |
| `@payloadcms/tanstack-start` | `4.0.0-beta.6` | `pnpm-workspace.yaml:287` |
| `better-call` | **no catalog entry**; resolved `1.4.6` | patch key `pnpm-workspace.yaml:349`; lockfile `pnpm-lock.yaml:7355` |
| `graphql` (held on 16.x for payload) | `16.15.0` | `pnpm-workspace.yaml:298` |

`minimumReleaseAgeExclude` also lists `@payloadcms/{db-postgres,drizzle,graphql,plugin-mcp,tanstack-start,translations,ui}@4.0.0-beta.6` and `payload@4.0.0-beta.6` (`:82-89`), `@better-auth/{core,drizzle-adapter,kysely-adapter,memory-adapter,mongo-adapter,oauth-provider,passkey,prisma-adapter,telemetry}@1.7.28` (`:102-110`), and `better-auth@1.7.28` (`:114`).

`patchedDependencies` (`pnpm-workspace.yaml:345-355`):

```
'@better-auth/core@1.7.28': patches/@better-auth__core@1.7.28.patch                (:346)
'@delmaredigital/payload-better-auth@0.40.0-next.0': patches/@delmaredigital__payload-better-auth@0.40.0-next.0.patch  (:347)
'@reactvision/react-viro': patches/@reactvision__react-viro.patch                  (:348)
better-call@1.4.6: patches/better-call@1.4.6.patch                                 (:349)
metro@0.87.1: patches/metro@0.87.1.patch                                           (:350)
metro-runtime@0.87.1: patches/metro-runtime@0.87.1.patch                           (:351)
react-native-graph@1.4.0: patches/react-native-graph@1.4.0.patch                   (:352)
react-native-nitro-fetch@1.11.0: patches/react-native-nitro-fetch@1.11.0.patch     (:353)
react-native-skia@3.12.0: patches/react-native-skia@3.12.0.patch                   (:354)
three@0.187.0: patches/three@0.187.0.patch                                         (:355)
```

#### 2.2 The master prompt's claims, checked

| claim | verdict | evidence |
|---|---|---|
| "better-auth 1.7.10" | **Refuted for local HEAD** (1.7.28). True on GitHub main. | Local `pnpm-workspace.yaml:267`; main `git show 5ed8cf83:pnpm-workspace.yaml` line 232. |
| "@better-auth/passkey 1.7.10" | **Refuted for local HEAD** (1.7.28). True on main. | Local `:268`; main line 233. |
| patch `@better-auth__core@1.7.10.patch` | **Refuted for local HEAD**: it is `@better-auth__core@1.7.28.patch`. True on main. | Local `:346`; main line 315. |
| patch `better-auth@1.7.10.patch` | **Refuted for local HEAD**: no `better-auth@*.patch` exists. On main only. | Local `patches/` listing; main line 319. Dropped in `11391190`: "better-auth 1.7.28 unwraps the api-invoker envelope itself in runBeforeHooks, which is what the dropped patch did." |
| patch `better-call@1.4.2.patch` | **Refuted for local HEAD**: it is `better-call@1.4.6.patch`. True on main. | Local `:349`; main line 320. The rename changed 0 lines. |

The user's belief is confirmed: local shows 1.7.28, `better-call@1.4.6`, and no `better-auth@*.patch`. The prompt's pins describe GitHub `main` at `5ed8cf83` (catalog lines 231-235, `patchedDependencies` lines 314-327 there).

#### 2.3 What each auth patch changes (one line each)

- `@better-auth__core@1.7.28.patch`: `isAPIError` matches by name only when `statusCode` is a number, so Payload's `APIError` stops rendering as `200 <status>` with no body.
- `better-call@1.4.6.patch`: the same `isAPIError` narrowing in `utils.{cjs,mjs}`, plus `toResponse` unwraps a `{headers, response}` envelope and returns the inner `Response` with merged headers.
- `@delmaredigital__payload-better-auth@0.40.0-next.0.patch`: adapter methods translate an escaping Payload `APIError` into a plain `Error` (real 500, logged), and `getCollection` computes the double-s fix from the schema key, so `jwks` no longer becomes `jwkss`.
- `better-auth@1.7.10.patch` (main only, gone locally): `runBeforeHooks` in `dist/api/dispatch.mjs` skipped an api-invoker `{headers, response}` envelope returned by a before-hook (it had broken the OAuth authorize redirect).

### 3. Is the JWKS slug fix in the patches?

Yes. `patches/@delmaredigital__payload-better-auth@0.40.0-next.0.patch` patches `getCollection` in `dist/adapter/index.js`: it adds `getDefaultModelName` to the adapter callback and changes `if (name.endsWith('ss') && !model.endsWith('ss'))` to test `key` from `getDefaultModelName(model)`. The patch comment says the factory passes the resolved name `'jwkss'`, so the old test was always true and the slug stayed unfixed. The catalog comment at `pnpm-workspace.yaml:261-265` names it "the jwkss double-s slug fix".

In NYC-MON only the Alexa OAuth plugins load `jwt` with JWKS (`packages/payload/src/auth/oauth/plugins.ts:43-47`). The `jwks` table comes from migration `20261008_181202_alexa_oauth`. Once `oauth-provider` is left behind, ATELIER has no `jwks` model and the slug half of the patch does nothing; the APIError half still applies to every adapter call. Keep the patch whole.

### 4. Database block and mount points

`packages/payload/src/payload.config.ts:144-154`:

```ts
db: postgresAdapter({
  pool: {
    connectionString: process.env.DATABASE_URL,   // :146
    max: 8,                                       // :147
    connectionTimeoutMillis: 10_000,              // :148
    query_timeout: 30_000,                        // :149
  },
  push: process.env.PAYLOAD_PUSH === 'true',      // :151
  schemaName: 'payload',                          // :152
  migrationDir: path.resolve(dirname, 'migrations'), // :153
}),
```

No `idleTimeoutMillis` and no SSL options are set in the file; Neon's SSL comes from the connection string (not checked, since `.env` files were not read).

Mount points:

| mount | where it is set |
|---|---|
| `/payload-api` (Payload REST) | `PAYLOAD_API_ROUTE = '/payload-api'` at `packages/payload/src/auth/options.ts:49`; applied as `routes: { api: PAYLOAD_API_ROUTE }` at `packages/payload/src/payload.config.ts:59-61`. Served by `apps/admin-vite/src/routes/_payload/payload-api.$.ts:56` (`createFileRoute('/_payload/payload-api/$')`, `handleEndpoints` at `:40-44`, all methods at `:58-65`). |
| `/payload-api/auth` (Better Auth) | `AUTH_BASE_PATH = '/auth'` at `options.ts:50`, passed as `authBasePath` at `payload.config.ts:105`; Better Auth `basePath: \`${PAYLOAD_API_ROUTE}${AUTH_BASE_PATH}\`` at `options.ts:267`. Clients hard-code it: `packages/auth/src/paths.ts:6` and `packages/payload/src/admin/console/auth-client.ts:11`. Arrives through the same `handleEndpoints` call (`payload-api.$.ts:1-5`). |
| `/payload-api/mcp` | `mcpPlugin` at `payload.config.ts:67-89` (comment `:67`). |
| `/admin` | Payload default `routes.admin` (not overridden in `payload.config.ts`); `apps/admin-vite/src/routes/_payload/admin.$.tsx:14` and `routes/index.tsx:13` redirect `/` there. |

### 5. Environment variables the ported files read (names only)

No `.env` file was read. Names come from `process.env.*` reads in the PORT/ADAPT files.

Needed after the port:

- Database and Payload: `DATABASE_URL` (`payload.config.ts:146`), `PAYLOAD_SECRET` (`:178`; also signs staged-upload tokens via `req.payload.secret`, `endpoints/models.ts:24`, `:38`), `PAYLOAD_PUSH` (`:151`), `NODE_ENV` (`:38`).
- Bunny: `BUNNY_STORAGE_ZONE`, `BUNNY_STORAGE_PASSWORD`, `BUNNY_CDN_URL` (`payload.config.ts:40-42`, `storage/bunnyMedia.ts:18-20`), `BUNNY_STORAGE_REGION` (`bunnyMedia.ts:51`).
- Better Auth: `BETTER_AUTH_URL` (`auth/env.ts:155`), `BETTER_AUTH_SECRET` (`:157`), `BETTER_AUTH_TRUSTED_ORIGINS` (`:158`), `NEXT_PUBLIC_SITE_URL` (`:156`; also `site-content/preview.ts:6`).
- Mail: `RESEND_API_KEY` (`env.ts:159`), `AUTH_EMAIL_FROM` (`:160`), `AUTH_REQUIRE_EMAIL_VERIFICATION` (`:161`).
- Social: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (`:121`), `GOOGLE_IOS_CLIENT_ID`, `GOOGLE_ANDROID_CLIENT_ID` (`:127`), `APPLE_CLIENT_ID`, `APPLE_CLIENT_SECRET` (`:131`), `APPLE_APP_BUNDLE_IDENTIFIER` (`:166`).
- Staff: `AUTH_STAFF_REQUIRE_TWO_FACTOR` (`collections/Users.ts:16`).
- Device sign-in, only if `deviceAuthorization` stays: `AUTH_DEVICE_CLIENT_IDS` (`env.ts:135`).
- Website editor: `SITE_PREVIEW_SECRET` (`preview.ts:8`), `SITE_EMBED_ORIGINS` (`site-content/schema.ts:51`), `NYCMON_SITE_EDITOR` (`payload.config.ts:142`, to rename), importer and test vars `SITE_SEED_MANIFEST`, `SITE_IMPORT_SOURCE_ORIGIN`, `SITE_IMPORT_APPLY`, `SITE_IMPORT_LOCAL_TEST`, `SITE_IMPORT_RUN`, `SITE_EDITOR_TEST_CONFIRM` (`site-content/*.mjs`).

Left behind with the LEAVE files: `AUTH_SMS_TRANSPORT`, `AUTH_SMS_ALLOWED_COUNTRIES`, `AWS_REGION`, `AWS_SNS_ORIGINATION_NUMBER` (`env.ts:134-148`), `AMAZON_LWA_CLIENT_ID`, `AMAZON_LWA_CLIENT_SECRET` (`:132`), `AMAZON_LWA_LOCAL_SIGNUP` (`options.ts:194`), `ADMIN_ALLOWED_EMAILS`, `APP_ALLOWED_EMAILS` (`env.ts:136-137`), `AUTH_ISSUER`, `OAUTH_ALEXA_CLIENT_ID`, `OAUTH_ALEXA_CLIENT_SECRET`, `OAUTH_ALEXA_REDIRECT_URIS`, `OAUTH_SIM_CLIENT_ID`, `OAUTH_SIM_CLIENT_SECRET`, `OAUTH_SIM_REDIRECT_URIS`, `MCP_RESOURCE_URI` (`auth/oauth/config.ts:112-156`), `V1_MCP_SERVICE_KEY` (`v1/service-caller.ts`), `WAITLIST_FORWARD_SECRET` (`admin/console/waitlist.ts`), `ELEVENLABS_API_KEY` (`v1/mon-voice.ts`).

### 6. Couplings and surprises the porting agents need

1. **Pins in the prompt are from GitHub main, not local HEAD.** See section 2.2. Local HEAD is 19 unpushed commits ahead on `spike/pixi3d-kit`.
2. **PORT-listed files import LEAVE-listed files.** `Users.ts:3`, `endpoints/helpers.ts:3`, `views/Views.tsx:3` import `hasConsoleAccess` from the admin allowlist. `MonModels.ts:3` imports the Mon roster from `@acme/content`. `AuditEvents.ts:4` imports `IdSchema` through `collections/core.ts`, which re-exports Mon/egg/consent schemas. `ModelsClient.tsx:12` imports `StillArtPanel` (MonArt). `auth/options.ts` imports age, phone, SMS, Amazon, Alexa OAuth and both allowlists (`:6-35`). `payload.config.ts:12-14`, `:17` import deletion, both allowlists and account merge. None of these can be copied as is.
3. **A personal email address is hard-coded** as the allowlist default: `packages/payload/src/auth/env.ts:48` (`OWNER_EMAIL`). It must not reach ATELIER.
4. **Not on either list in W4, so a decision is needed:** `@payloadcms/plugin-mcp` (`payload.config.ts:70-89`, scoped to `mon-models`), `deviceAuthorization`, `oneTimeToken` + `handoff`, `username`, account deletion (`auth/deletion.ts` is Mon-specific, yet `payload.config.ts` depends on it), the Website editor (`site-content/plugin.ts`, off unless `NYCMON_SITE_EDITOR=1`), `@reactvision/react-viro` patch.
5. **The spatial package files named in the prompt exist** at local HEAD: `packages/spatial/MonModelViewer.tsx`, `modelBounds.ts`, `modelFraming.ts`, `modelTurn.ts`, `glbDequantize.ts` (each with a `.test.ts`). The console imports them as `@acme/spatial/model-viewer` and `@acme/spatial/model-turn` (`ModelsClient.tsx:9`, `:16`; `packages/spatial/package.json:19-20`). `MonModelViewer.tsx` also imports `@acme/theme`, `@acme/ui/net`, `@acme/ui/tw` (`:4`, `:9-10`). Its file was not audited row by row; it is outside the five directories.
6. **Every file the prompt names exists.** Port list: all present. Leave list: `auth/age.ts`, `auth/social-age.ts`, `auth/amazon.ts`, `auth/sms.ts`, `auth/sms-quota.ts`, `auth/phone.ts`, `collections/GuardianConsents.ts`, `auth/admin-allowlist.ts`, `auth/app-allowlist.ts` all present. `Redirects#CollectionRedirect` is `admin/console/Redirects.tsx:24`; `readGlb` is `collections/glb.ts:60`.
7. **Two ADRs numbered 0005** (`0005-alexa-mcp-transport.md`, `0005-neon-and-bunny-media.md`). The Neon/Bunny one is meant.
8. **`better-call` has no catalog pin**; it arrives transitively and is pinned only by the patch key (`pnpm-workspace.yaml:349`) and the lockfile (`pnpm-lock.yaml:7355`). A different resolved version in ATELIER would silently skip the patch.

## 6. Version fit (Payload 4.0.0-beta.6 and 4.0.0-beta.12)

Checked 2026-11-28. Every shell command ran after `source /Volumes/QNX/work/uss-env.sh`. Raw npm JSON for each package and version is in
(audit scratch files, not committed) (`<pkg>.b6.json`, `<pkg>.b12.json`, `<pkg>.all.json`). The semver results are in (audit scratch files, not committed).

### Summary

| Question | Verdict |
|---|---|
| Q4: use the latest beta (`beta` dist-tag = 4.0.0-beta.12)? | **Feasible, with two code changes.** Every package has a beta.12 build whose peers accept payload 4.0.0-beta.12 exactly. On beta.12, NYC-MON's admin-vite build passes with payload-better-auth 0.40.0-next.0 plus its patch. Typecheck fails with 1 error (the `useTheme().setTheme('auto')` API change). With payload-better-auth 0.40.0-next.2 the build also fails (`drizzle-orm` unresolved). |
| Q5: every plugin has a matching build and peer range? | **Yes, for beta.6 and beta.12.** None returned E404. Every `payload` peer is pinned to the exact same version. At beta.12 every React-peered package needs `react ^19.3.1`, so **react 19.3.0 is rejected**. NYC-MON is on 19.3.1, which passes. |

Blocking items:
1. **react 19.3.0 is out for beta.12.** `@payloadcms/ui`, `plugin-ecommerce`, `plugin-seo`, `plugin-form-builder`, `richtext-lexical`, `live-preview-react` and `tanstack-start` all peer `^19.3.1` (peercheck.tsv rows 4, 8, 10, 12, 14, 16, 18: `react19.3.0=false`). Pin react 19.3.1, published 2026-10-14.
2. **`@payloadcms/next@4.0.0-beta.12` peers `next >=16.4.5 <17.0.0`.** next 16.4.2 fails and 16.4.6 passes (peercheck.tsv row 6). NYC-MON's catalog already has `next: 16.4.6` (pnpm-workspace.yaml:223).
3. **payload-better-auth 0.40.0-next.2 is not a drop-in.** The NYC-MON patch fails on it (hunk #3). next.2 also pulls in `drizzle-orm`, which breaks the admin-vite build, and still ships one of the two bugs that patch fixes. Details in the beta.12 section.
4. **better-auth 1.7.29 can't install today.** It was published 2026-11-28T16:30:57Z. NYC-MON keeps pnpm's 24-hour release-age gate (pnpm-workspace.yaml:52-55). 1.7.28 satisfies every peer.

### Part A: npm (beta.6 and beta.12)

Commands, run once per package `P` (output in `npm6/`):

```
npm view $P@4.0.0-beta.6  version peerDependencies dependencies --json
npm view $P@4.0.0-beta.12 version peerDependencies dependencies --json
npm view $P versions dist-tags time --json
```

dist-tags are the same for every `@payloadcms/*` package except tanstack-start (from `npm6/*.all.json`):

```
payload: {"beta":"4.0.0-beta.12","latest":"3.94.2","canary":"4.0.0-canary.20261128","internal":"4.0.0-internal.d90eddd",...}
@payloadcms/tanstack-start: {"beta":"4.0.0-beta.12","latest":"4.0.0-beta.12","internal":"4.0.0-internal.d90eddd","canary":"4.0.0-canary.20261128"}
```

The 4.x line for each package has 4.0.0-beta.0 through 4.0.0-beta.12 (13 betas), plus 51 canary and 140 internal builds. tanstack-start has 43 canary and 130 internal. No package skips a beta number.

Publish times (from `time` in `*.all.json`):

| Package | 4.0.0-beta.6 | 4.0.0-beta.12 |
|---|---|---|
| payload | 2026-10-29T15:38:22Z | 2026-11-24T16:50:19Z |
| plugin-ecommerce | 2026-10-29T15:44:24Z | 2026-11-24T16:56:22Z |
| plugin-seo | 2026-10-29T15:41:12Z | 2026-11-24T16:53:41Z |
| plugin-form-builder | 2026-10-29T15:39:18Z | 2026-11-24T16:54:27Z |
| richtext-lexical | 2026-10-29T15:43:08Z | 2026-11-24T16:52:32Z |
| live-preview-react | 2026-10-29T15:39:27Z | 2026-11-24T16:51:18Z |
| db-postgres | 2026-10-29T15:34:51Z | 2026-11-24T16:51:24Z |
| tanstack-start | 2026-10-29T15:33:17Z | 2026-11-24T16:50:35Z |
| ui | 2026-10-29T15:38:07Z | 2026-11-24T16:55:13Z |
| next | 2026-10-29T15:31:25Z | 2026-11-24T16:50:19Z |

Peer dependencies (exact JSON from `jq -c '{version,peerDependencies}'`):

```
payload@4.0.0-beta.6        {"graphql":"^16.8.1"}
payload@4.0.0-beta.12       {"graphql":"^16.8.1"}
plugin-ecommerce@beta.6     {"react":"^19.0.1 || ^19.1.2 || ^19.2.1","payload":"4.0.0-beta.6","react-dom":"^19.0.1 || ^19.1.2 || ^19.2.1"}
plugin-ecommerce@beta.12    {"react":"^19.3.1","payload":"4.0.0-beta.12","react-dom":"^19.3.1"}
plugin-seo@beta.6           same shape as ecommerce@beta.6
plugin-seo@beta.12          {"react":"^19.3.1","payload":"4.0.0-beta.12","react-dom":"^19.3.1"}
plugin-form-builder@beta.6  same shape as ecommerce@beta.6
plugin-form-builder@beta.12 {"react":"^19.3.1","payload":"4.0.0-beta.12","react-dom":"^19.3.1"}
richtext-lexical@beta.6     {"react":"^19.0.1 || ^19.1.2 || ^19.2.1","payload":"4.0.0-beta.6",...,"@faceless-ui/modal":"3.0.2","@faceless-ui/scroll-info":"2.0.0"}
richtext-lexical@beta.12    {"react":"^19.3.1","payload":"4.0.0-beta.12","react-dom":"^19.3.1","@faceless-ui/modal":"3.0.2","@faceless-ui/scroll-info":"2.0.0"}
live-preview-react@beta.6   {"react":"^16.8.0 || ^17.0.0 || ^18.0.0 || ^19.0.1 || ^19.1.2 || ^19.2.1",...}   (no payload peer)
live-preview-react@beta.12  {"react":"^16.8.0 || ^17.0.0 || ^18.0.0 || ^19.3.1",...}                         (no payload peer)
db-postgres@beta.6          {"payload":"4.0.0-beta.6"}
db-postgres@beta.12         {"payload":"4.0.0-beta.12"}
tanstack-start@beta.6       {"vite":">=8.0.0","react":"^19.0.0","graphql":"^16.8.1","payload":"4.0.0-beta.6","react-dom":"^19.0.0","@vitejs/plugin-rsc":"^0.5.21","@vitejs/plugin-react":"^6.0.0","@tanstack/react-start":"^1.169.1","@tanstack/react-router":"^1.170.44"}
tanstack-start@beta.12      {"vite":">=8.0.0","react":"^19.3.1","graphql":"^16.8.1","payload":"4.0.0-beta.12","react-dom":"^19.3.1","@vitejs/plugin-rsc":"^0.5.38","@vitejs/plugin-react":"^6.0.0","@tanstack/react-start":"^1.169.1","@tanstack/react-router":"^1.170.44"}
ui@beta.6                   {"react":"^19.0.1 || ^19.1.2 || ^19.2.1","payload":"4.0.0-beta.6","react-dom":"^19.0.1 || ^19.1.2 || ^19.2.1"}
ui@beta.12                  {"react":"^19.3.1","payload":"4.0.0-beta.12","react-dom":"^19.3.1"}
next@beta.6                 {"next":">=16.4.0 <17.0.0","graphql":"^16.8.1","payload":"4.0.0-beta.6"}
next@beta.12                {"next":">=16.4.5 <17.0.0","graphql":"^16.8.1","payload":"4.0.0-beta.12"}
```

NYC-MON also uses `@payloadcms/plugin-mcp` (pnpm-workspace.yaml:283), so I checked it as well. beta.6 peers `{"payload":"4.0.0-beta.6"}`. beta.12 peers `{"payload":"4.0.0-beta.12","@payloadcms/ui":"4.0.0-beta.12"}`, so it adds a ui peer.

None of the packages peer on stripe. plugin-ecommerce declares no stripe dependency or peer in either version (`npm6/_payloadcms_plugin-ecommerce.b*.json`).

#### Per-package verdicts

Checked with `semver.satisfies(v, range, {includePrerelease:true})` (semver@7, `peercheck.mjs`).

| Package | beta.6 exists | peer accepts payload beta.6 | react 19.3.0 @ b6 | beta.12 exists | peer accepts payload beta.12 | react 19.3.0 @ b12 | react 19.3.1 @ b12 |
|---|---|---|---|---|---|---|---|
| payload | yes | n/a | n/a | yes | n/a | n/a | n/a |
| plugin-ecommerce | yes | yes (exact) | yes | yes | yes (exact) | **no** | yes |
| plugin-seo | yes | yes (exact) | yes | yes | yes (exact) | **no** | yes |
| plugin-form-builder | yes | yes (exact) | yes | yes | yes (exact) | **no** | yes |
| richtext-lexical | yes | yes (exact) | yes | yes | yes (exact) | **no** | yes |
| live-preview-react | yes | no payload peer | yes | yes | no payload peer | **no** | yes |
| db-postgres | yes | yes (exact) | no react peer | yes | yes (exact) | no react peer | no react peer |
| tanstack-start | yes | yes (exact) | yes | yes | yes (exact) | **no** | yes |
| ui | yes | yes (exact) | yes | yes | yes (exact) | **no** | yes |
| next | yes | yes (exact) | no react peer | yes | yes (exact); next ≥16.4.5 | no react peer | no react peer |
| plugin-mcp | yes | yes (exact) | no react peer | yes | yes (exact) + ui beta.12 | no react peer | no react peer |

react versions: `npm view react dist-tags` gives `latest: 19.3.1`. 19.3.0 was published 2026-09-09T17:21:30Z and 19.3.1 on 2026-10-14T16:47:15Z. next: `latest 16.4.6`. The 16.4.x releases are 16.4.0 through 16.4.6.

### Part B: NYC-MON admin-vite on beta.6 (the committed state)

- Copy: `git clone --no-hardlinks ~/nyc-mon /Volumes/QNX/work/atelier-audit-nycmon`. HEAD `718994d85af6f03c31f51e9fd35c96089623a018` (branch `spike/pixi3d-kit`, committed 2026-11-25T06:49:31-05:00, "wip(spike): native Hatch stage, built but not yet run on the phone (PR 3)"). ~/nyc-mon has 35 uncommitted or untracked paths (`git status --porcelain | wc -l`). The clone contains only committed HEAD.
- Package names: `apps/admin-vite/package.json` is `"admin-vite"`. `packages/payload` is `"@acme/payload"`.
- pnpm 12.8.1 (`package.json:7` `packageManager`).

#### Install

`pnpm install --frozen-lockfile --filter "admin-vite..."`. **PASS** (exit 0, 1525 packages, "Done in 14m 43.6s using pnpm v12.8.1"). No minimumReleaseAge or private-git errors.

`packages/payload` typecheck then failed with 10 errors, all in `../mcp-server/src/env.ts` (6) and `../web-sim/server/env.ts` (4). Example: `Cannot find module 'zod'`. Those sibling packages had not been installed. I added them with `pnpm install --frozen-lockfile --filter "admin-vite..." --filter "@acme/payload..." --filter "@acme/web-sim..." --filter "@acme/mcp-server..."` (exit 0) and reran.

#### Installed versions (read from `<dir>/node_modules/<pkg>/package.json`)

| | apps/admin-vite | packages/payload |
|---|---|---|
| payload | 4.0.0-beta.6 | 4.0.0-beta.6 |
| @payloadcms/tanstack-start | 4.0.0-beta.6 | not a dependency |
| @payloadcms/db-postgres | 4.0.0-beta.6 | 4.0.0-beta.6 |
| @payloadcms/ui | 4.0.0-beta.6 | 4.0.0-beta.6 |
| react | 19.3.1 | 19.3.1 |
| @delmaredigital/payload-better-auth | 0.40.0-next.0 | 0.40.0-next.0 |
| better-auth | 1.7.28 | 1.7.28 |

#### Build: `pnpm --filter admin-vite build` (`vite build`), no env vars set

**PASS** (exit 0). It needed no env vars: the copy has no `.env`/`.env.local`, only `.env.example` and `.env.r2.example`. I set no fake values. The output ends with only a `COMMONJS_VARIABLE_IN_ESM` warning (`@jsdevtools/ono`) and a CSS nesting warning. Last lines:

```
.vercel/output/functions/__server.func/_libs/@payloadcms/db-postgres.mjs                3,793.16 kB │ gzip: 826.30 kB
[COMMONJS_VARIABLE_IN_ESM] The CommonJS `module` variable is treated as a global variable in an ECMAScript module and may not work as expected
✓ built in 16.67s
[PLUGIN_TIMINGS] JavaScript callbacks ran for 8.6s of this 16.6s build (52%).
  - plugin nitro:externals buildEnd (36%, 6.0s, 1 call)
  - plugin nitro:import-attributes transform (9%, 1.6s, 44 calls)
  - plugin nitro:externals resolveId (117 calls)
  - plugin nitro:virtual-deps resolveId (28 calls)
  - plugin rsc:use-server transform (2504 calls)
ℹ Generated .vercel/output/nitro.json
[nitro] ✔ You can preview this build using npx vite preview
[nitro] ✔ You can deploy this build using npx nitro deploy --prebuilt
pnpm build  30.63s user 7.78s system 27% cpu 2:17.92 total
exit=0
```

The build does not check runtime against a database. That stays NOT VERIFIED.

#### Typecheck (`tsc --noEmit`)

- apps/admin-vite: **PASS** (exit 0).
- packages/payload: **PASS** (exit 0) once the siblings were installed.

### beta.12

#### 1. Peers

See Part A. Every package has a 4.0.0-beta.12 build, and every payload peer is exactly `4.0.0-beta.12`. React must be ≥19.3.1, and `@payloadcms/next` needs next ≥16.4.5.

#### 2. `@delmaredigital/payload-better-auth@0.40.0-next.2`

- Exists: `dist-tags` gives `{"next":"0.40.0-next.2","latest":"0.14.2"}`. The 0.40 line is next.0 (2026-10-22T14:42:15Z), next.1, and next.2 (2026-11-09T16:35:59Z).
- Peers (same as next.0):
  ```
  {"next":">=16.4.1 <17","react":">=19.2.1 <20","payload":">=4.0.0-beta.0 <4.0.0-canary.0 || >=4.0.0-canary.37 <5","better-auth":">=1.7.7 <2","@payloadcms/ui":"<same as payload>","@payloadcms/next":"<same as payload>","@better-auth/api-key":">=1.7.7 <2","@better-auth/passkey":">=1.7.7 <2"}
  ```
  semver: payload 4.0.0-beta.6 → true, 4.0.0-beta.12 → true. better-auth 1.7.28 and 1.7.29 → true. react 19.3.1 → true, next 16.4.6 → true.
- New in next.2: `dependencies: {"drizzle-orm":"0.45.2","qrcode.react":"^4.2.0"}`. next.0 had only `qrcode.react`.
- Newest better-auth 1.x: `latest 1.7.29` (published 2026-11-28T16:30:57Z, today). 1.7.28 was published 2026-11-24T15:16:40Z. `@better-auth/passkey` latest is also 1.7.29, which peers `better-auth ^1.7.29`, `@better-auth/core ^1.7.29` and `better-call ~1.4.5`. better-auth 1.7.29 pins `better-call 1.4.6` and `@better-auth/core 1.7.29`. Today pnpm's 24-hour release-age gate blocks 1.7.29 (pnpm-workspace.yaml:52-55, and the `minimumReleaseAgeExclude` list pins only `better-auth@1.7.28` at :114). 1.7.28 is the newest version that installs today, and it satisfies the peer. 1.7.29 should install once it is 24 hours old, around 2026-11-29T16:31Z.
- NYC-MON declares no `@better-auth/api-key`. A grep of `apps/*/package.json` and `packages/*/package.json` found none, so that peer is unmet. The beta.12 install did not list it under `pnpm peers check`, so I record it as unverified rather than a confirmed warning.

#### 3. NYC-MON auth patches

`patchedDependencies` at HEAD (pnpm-workspace.yaml:345-349): `@better-auth/core@1.7.28`, `@delmaredigital/payload-better-auth@0.40.0-next.0`, `better-call@1.4.6`.

**`better-auth@1.7.x.patch`**: it is not in the local tree at HEAD (`ls patches/`). Commit `100ce6da` ("docs(spike): seam findings from the first web run", 2026-11-25) deleted `patches/better-auth@1.7.28.patch`. Its message says "The better-auth patch is gone from the patch list." GitHub `main` still has `patches/better-auth@1.7.10.patch` (`gh api repos/mikevocalz/nyc-mon/contents/patches`), alongside `@better-auth__core@1.7.10.patch` and `better-call@1.4.2.patch`. In that patch, `dist/api/dispatch.mjs` `runBeforeHooks` skips a hook return shaped `{headers, response}`.

Tarballs packed with `npm pack` into `/Volumes/QNX/work/atelier-audit-packs` and extracted (now deleted):

| Patch / hunk | Bug it fixes | New version checked | Still present? | Evidence |
|---|---|---|---|---|
| `@better-auth__core@1.7.28.patch`: `isAPIError` requires numeric `statusCode` | Payload's `APIError` (name "APIError", numeric `status`, no `statusCode`) is rendered as better-call's error, giving `200 500` with an empty body | @better-auth/core@1.7.29 | **Yes** | `dist/utils/is-api-error.mjs:5`: `return error instanceof APIError \|\| error instanceof APIError$1 \|\| error?.name === "APIError";` |
| `better-call@1.4.6.patch`, hunks 1-2: same `isAPIError` change in `dist/utils.{mjs,cjs}` | same | better-call@1.4.6 (newest in range: better-auth 1.7.29 pins 1.4.6; latest tag 1.4.6) | **Yes** | `dist/utils.mjs:60` and `dist/utils.cjs:60`: `return error instanceof APIError \|\| error?.name === "APIError";` |
| `better-call@1.4.6.patch`, hunks 3-4: unwrap `{headers, response}` envelope in `toResponse` | the envelope gets JSON-stringified into the body and the inner Response is lost | better-call@1.4.6 | **Yes** | `dist/to-response.mjs:127-132` goes straight from the `isAPIError` branch to `let body = data;`. `grep data.response` finds nothing in `to-response.{mjs,cjs}` |
| `better-auth@1.7.10.patch` (main only): skip envelope-shaped hook returns in `runBeforeHooks` | authorize returned `{"headers":{},"response":{...}}` in place of the redirect | better-auth@1.7.29 | **Yes** | `dist/api/dispatch.mjs:124`: `return hookReturn;` with no envelope check (:121-125) |
| `@delmaredigital__payload-better-auth@0.40.0-next.0.patch`, hunk 1+4: `toAdapterError` / `withPayloadErrorTranslation` wrap adapter methods | a Payload `APIError` escaping the adapter answers `200 500` with no body | payload-better-auth@0.40.0-next.2 | **Yes, except 404s.** next.2 adds `isNotFoundError` (`dist/adapter/index.js:321`) for id-targeted 404s only. | Other errors are rethrown raw: `create` → `throw error;` (:421-428). No `toAdapterError`/`withPayloadErrorTranslation` anywhere in the file, and it returns a plain object at :388 |
| same patch, hunks 2-3: `getCollection` uses `getDefaultModelName` for the double-s test | `jwkss` slug left unfixed | payload-better-auth@0.40.0-next.2 | **Fixed upstream, differently** | `dist/adapter/index.js:310-316`: `if (name.endsWith('ss')) { return name.slice(0, -1); }` with the comment "removing one 's' from any 'ss' name gives the slug". Inference, not tested: a model whose real name ends in "ss" would now lose an "s". |

#### 4. NYC-MON copy bumped to beta.12

Edits in the copy only: `sed` replaced every `4.0.0-beta.6` in `pnpm-workspace.yaml` with `4.0.0-beta.12`, covering the catalog (:278-287) and `minimumReleaseAgeExclude` (:82-89). It also changed `@delmaredigital/payload-better-auth` to `0.40.0-next.2` and retargeted its `patchedDependencies` key. better-auth stayed at 1.7.28 (release-age gate, above). react was already 19.3.1 and next 16.4.6.

**Run 1: PBA next.2 with the next.0 patch.** `pnpm install --no-frozen-lockfile` (same four filters) gave exit 1:

```
Error: ERR_PNPM_PATCH_FAILED
  × installing dependencies
  ╰─▶ Could not apply patch .../patches/@delmaredigital__payload-better-auth@0.40.0-next.0.patch to .../@delmaredigital+payload-better-auth@0.40.0-next.2_.../dist/adapter/index.js: error applying hunk #3
```

The `@better-auth/core` and `better-call` patches applied, since those versions did not change.

**Run 2: PBA next.2, patch dropped.** Install exit 0. `pnpm peers check` lists nothing for Payload or the auth packages. The only issues are esbuild/vite, eslint 10, typescript 7 vs typescript-eslint, and rive vs nitro-modules.

Installed: admin-vite has payload, tanstack-start, db-postgres and ui at 4.0.0-beta.12, PBA 0.40.0-next.2, better-auth 1.7.28, react 19.3.1. packages/payload has payload, db-postgres, ui and plugin-mcp at 4.0.0-beta.12, plus the same PBA and better-auth.

- Typecheck apps/admin-vite: **FAIL**, 1 error. Typecheck packages/payload: **FAIL**, the same error:
  ```
  src/admin/console/Shell.tsx(185,80): error TS2345: Argument of type '"auto" | "dark" | "light"' is not assignable to parameter of type 'Theme'.
    Type '"auto"' is not assignable to type 'Theme'.
  ```
  Cause: a Payload API change. In ui beta.6, `useTheme().setTheme` takes `'auto' | Theme` (`dist/providers/Theme/index.d.ts:10`). In ui beta.12, `dist/providers/Theme/context.d.ts:16` has `setTheme: (theme: Theme) => void`, with the comment "Use `useRootTheme` for automatic mode". The new `RootThemeContext.setTheme` (:22) takes `'auto' | Theme`. The fix is to call `useRootTheme()` in `ConsoleEditorNav` (packages/payload/src/admin/console/Shell.tsx:182). I did not apply or verify that fix.
- Build: **FAIL**:
  ```
  ✗ Build failed in 12.92s
  error during build:
  Build failed with 1 error:
  Error: [vite]: Rolldown failed to resolve import "drizzle-orm" from ".../apps/admin-vite/node_modules/.nitro/vite/services/ssr/assets/payload.config-Cd_kHAYT.js".
  This is most likely unintended because it can break your application at runtime.
  If you do want to externalize this module explicitly add it to
  `build.rolldownOptions.external`
  ```
  The import comes from PBA next.2 `dist/adapter/atomic-postgres.js:1` (`import { sql, and, ... } from 'drizzle-orm'`). No file under `packages/payload/src` or `apps/admin-vite/src` imports `drizzle-orm`.

**Run 3 (isolation): payload beta.12 with PBA reverted to next.0 and its patch restored.** Install exit 0 (`0.40.0-next.0 / payload 4.0.0-beta.12`). Build **PASS** (`[nitro] ✔ You can deploy this build using npx nitro deploy --prebuilt`). Both typechecks still fail with the same `Shell.tsx(185,80)` error.

Errors in the beta.12 runs, grouped by cause:
1. Payload ui beta.12 theme API change: 1 TS error, seen in both typechecks. Payload-side; needs a code change.
2. PBA next.2 new `drizzle-orm` import: admin-vite build fails. PBA-side. A likely fix is declaring `drizzle-orm` in admin-vite or adding it to the nitro/vite externals or `noExternal` (inference, not tested).
3. PBA next.2 vs the next.0 patch: install fails at hunk #3. Upstream fixed the double-s bug but not the error-translation bug, so a rewritten patch would still need hunks 1 and 4.

Not verified: runtime behaviour (no DB, no server started), whether better-auth 1.7.29 typechecks or builds, and the Shell.tsx fix.

### Cleanup

- `git -C /Volumes/QNX/work/atelier-audit-nycmon status --porcelain` before deletion showed `M pnpm-lock.yaml` and `M pnpm-workspace.yaml`, my own edits. HEAD was still `718994d8`, so there was nothing to push.
- Deleted `/Volumes/QNX/work/atelier-audit-nycmon`, `/Volumes/QNX/work/atelier-audit-packs`, `/Volumes/QNX/work/atelier-semver` (a semver@7 install used for the peer checks) and the `atelier-*` logs under `/Volumes/QNX/work`.
- I never wrote to ~/nyc-mon or ran anything inside it. I only read it: `git log/show/status/rev-parse`.

## 7. Ecommerce template map (`9402c41`)

Source: `github.com/payloadcms/payload`, directory `templates/ecommerce`, commit
`9402c414cfb0b4b863d52a8ad3b5e99bad2025f9` (committed 2026-11-28T05:35:27Z,
"feat(sdk): add logout, access, validate, duplicate, unlock and renameFile (#20003)").

Every citation below is `path:line` relative to `templates/ecommerce/` at that SHA
unless it starts with `packages/` (monorepo package source at the same SHA).
Permalink base: `https://github.com/payloadcms/payload/blob/9402c414cfb0b4b863d52a8ad3b5e99bad2025f9/templates/ecommerce/`.

Method: sparse shallow fetch of `templates/ecommerce` (255 files, tree not truncated),
plus `gh api` reads of `packages/plugin-ecommerce` source, and `npm view` for published
beta metadata. Nothing was built or run. "NOT VERIFIED" marks anything I could not check.

Target version: the brief says Payload `4.0.0-beta.6`; a mid-task scope note from the
coordinating agent moved the target to the latest beta. `npm view payload dist-tags` on
2026-11-28 returns `beta: 4.0.0-beta.12` (published 2026-11-24T16:50:19Z; beta.6 was
published 2026-10-29T15:38:22Z). Section 6 compares against beta.12 and notes beta.6 only
where it differs.

---

### 1. Versions the template targets

The template does not pin Payload. Every `@payloadcms/*` package and `payload` itself are
`workspace:*` (`package.json:25-35`, `package.json:57`), so the template tracks the monorepo
at this SHA.

| Package | Template spec | Version at SHA | Citation |
|---|---|---|---|
| payload | `workspace:*` | 4.0.0-beta.12 | `package.json:57`; `packages/payload/package.json:3` |
| @payloadcms/plugin-ecommerce | `workspace:*` | 4.0.0-beta.12 | `package.json:30`; `packages/plugin-ecommerce/package.json:3` |
| @payloadcms/db-mongodb (the db adapter used) | `workspace:*` | 4.0.0-beta.12 | `package.json:26`; `packages/db-mongodb/package.json:3` |
| @payloadcms/db-postgres (not a template dep) | n/a | 4.0.0-beta.12 | `packages/db-postgres/package.json:3` |
| @payloadcms/plugin-seo / plugin-form-builder / richtext-lexical / next / ui / admin-bar / live-preview-react / email-nodemailer / translations | `workspace:*` | monorepo | `package.json:25-35` |
| next | `16.4.6` | | `package.json:55` |
| react / react-dom | `19.3.1` | | `package.json:60-61` |
| stripe (server SDK) | `18.5.0` | | `package.json:65` |
| @stripe/react-stripe-js / @stripe/stripe-js | `^3` / `^4.0.0` | | `package.json:42-43` |
| typescript | `6.0.3` | | `package.json:93` |
| node engine | `^24.22.3 \|\| >=26.13.1` | | `package.json:98` |

The SHA is 29 commits ahead of the `v4.0.0-beta.12` tag commit (`313d9da8`, GitHub compare
API). Between that tag and the SHA:
- `templates/ecommerce`: one file changed, `src/app/(payload)/admin/importMap.js` (a
  "do not modify generated import map" comment, #19909).
- `packages/plugin-ecommerce`, `packages/db-postgres`, `packages/plugin-form-builder`: no
  commits.
- `packages/payload`: 6 commits (#19898, #19932, #19921, #19903, #19909, #19897).
- `packages/plugin-seo`: 1 commit (#19921).

So the template is, for practical purposes, the beta.12 template. Whether it builds against
the published beta.12 tarballs instead of workspace links is NOT VERIFIED (no install/build
was run).

---

### 2. ecommercePlugin options (`src/plugins/index.ts`)

Imports: `ecommercePlugin` from `@payloadcms/plugin-ecommerce` (`src/plugins/index.ts:6`),
`stripeAdapter` from `@payloadcms/plugin-ecommerce/payments/stripe` (`src/plugins/index.ts:8`).
Both subpaths are declared exports of the plugin (`packages/plugin-ecommerce/package.json:39,44`;
also `./client/react` at `:69`, `./rsc` at `:49`).

Call site: `src/plugins/index.ts:79-130`.

| Option | Value in template | Citation |
|---|---|---|
| `access.adminOnlyFieldAccess` | `adminOnlyFieldAccess` | `src/plugins/index.ts:81` |
| `access.adminOrPublishedStatus` | `adminOrPublishedStatus` | `:82` |
| `access.customerOnlyFieldAccess` | `customerOnlyFieldAccess` | `:83` |
| `access.isAdmin` | `isAdmin` | `:84` |
| `access.isDocumentOwner` | `isDocumentOwner` | `:85` |
| `customers.slug` | `'users'` | `:87-89` |
| `orders.ordersCollectionOverride` | spreads default collection, appends `accessToken` text field (unique, indexed, sidebar, readOnly; `beforeValidate` sets `crypto.randomUUID()` on create or when empty) | `:90-117` |
| `payments.paymentMethods` | `[stripeAdapter({ secretKey: STRIPE_SECRET_KEY, publishableKey: NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY, webhookSecret: STRIPE_WEBHOOKS_SIGNING_SECRET })]` | `:118-126` |
| `products.productsCollectionOverride` | `ProductsCollection` | `:127-129` |
| `products.variants` | not set | n/a |
| `addresses`, `carts`, `currencies`, `inventory`, `transactions`, `slugMap` | not set | n/a |

Defaults the plugin fills in for the unset options (`packages/plugin-ecommerce/src/utilities/sanitizePluginConfig.ts`):
- `customers` defaults to `{ slug: 'users' }` (`:15-19`), so the template's explicit value matches the default.
- `addresses` enabled with default fields when unset (`:22-41`).
- `currencies` defaults to `{ defaultCurrency: 'USD', supportedCurrencies: [USD] }` (`:43-46`). The template README confirms USD only (`README.md:200-202`).
- `inventory` defaults to field name `inventory` (`:51-56`).
- `carts` defaults to `{ allowGuestCarts: true }` (`:59-72`).
- `transactions` defaults to `true` (`:78-80`).
- `products.variants` defaults to `true` when `products` is an object (`:90-94`).
- `access.isAuthenticated` and `access.publicAccess` get defaults; passed keys override (`:96-100`).

Plugin access type (`packages/plugin-ecommerce/src/types/index.ts:690-736`): required keys are
`adminOnlyFieldAccess`, `adminOrPublishedStatus`, `isAdmin`, `isDocumentOwner`; optional keys are
`customerOnlyFieldAccess`, `isAuthenticated`, `isCustomer`, `publicAccess`. The template passes all
four required keys plus `customerOnlyFieldAccess`, and omits `isCustomer` (used by the plugin to
auto-assign customer on address create, per the doc comment at `types/index.ts:715-722`). The plugin
config also accepts `slugMap?: Partial<CollectionSlugMap>` (`types/index.ts`, `EcommercePluginConfig`)
for renaming plugin slugs; the template does not use it.

Client side: `EcommerceProvider` from `@payloadcms/plugin-ecommerce/client/react` with
`enableVariants={true}`, a `cartsFetchQuery` populate map, and
`stripeAdapterClient({ publishableKey })` (`src/providers/index.tsx:2-3,18-44`).

Stripe webhook path used by the dev script: `/api/payments/stripe/webhooks` (`package.json:19`).

#### Collection slugs

Plugin-created slugs, from the generated config type (`src/payload-types.ts:231-251`):
`addresses`, `variants`, `variantTypes`, `variantOptions`, `products`, `carts`, `orders`,
`transactions`. Template-defined: `users`, `pages`, `categories`, `media`. From form builder:
`forms`, `form-submissions`. Payload internals: `payload-kv`, `payload-locked-documents`,
`payload-preferences`, `payload-migrations`, `payload-llm-instructions`. Globals: `header`,
`footer` (`src/payload-types.ts:290-293`).

Plugin source confirms `products` (`packages/plugin-ecommerce/src/collections/products/createProductsCollection.ts:55`,
read = `adminOrPublishedStatus`, writes = `isAdmin` at `:56-61`, `versions.drafts.autosave: true`
and `trash: true` at `:79-85`) and `orders` (`packages/plugin-ecommerce/src/collections/orders/createOrdersCollection.ts:193`,
read = `accessOR(isAdmin, isDocumentOwner)`, writes = `isAdmin` at `:195-198`).

Joins: `users.orders -> orders`, `users.cart -> carts`, `users.addresses -> addresses`,
`variantTypes.options -> variantOptions`, `products.variants -> variants`
(`src/payload-types.ts:252-264`; defined for users at `src/collections/Users/index.ts:58-87`).

---

### 3. Verification of the master prompt's starting map

| Claim | Verdict | Evidence |
|---|---|---|
| ecommercePlugin with Stripe adapter from `@payloadcms/plugin-ecommerce/payments/stripe` | Correct | `src/plugins/index.ts:6,8,118-126` |
| Access-function bundle in `src/plugins/index.ts` | Correct; five functions passed | `src/plugins/index.ts:13-17,80-86` |
| Products override in `src/collections/Products` | Correct; file is `src/collections/Products/index.ts`, export `ProductsCollection` (a `CollectionOverride`) | `src/collections/Products/index.ts:22` |
| Products: gallery rows tied to a variant option | Correct; `gallery` array, each row `image` + `variantOption` relationship to `variantOptions`, filtered to the product's `variantTypes` | `src/collections/Products/index.ts:79-132` |
| Products: layout blocks | Correct, but only three: CallToAction, Content, MediaBlock | `src/collections/Products/index.ts:134-138` |
| Products: related products | Correct; `relatedProducts` hasMany relationship to `products`, excludes self | `src/collections/Products/index.ts:145-166` |
| Products: SEO tab | Correct; tab `meta`, label `SEO` | `src/collections/Products/index.ts:170-196` |
| Pages with hero | Correct; `hero` group from `@/fields/hero` | `src/collections/Pages/index.ts:13,80-83` |
| Pages layout blocks | Correct; 8 blocks | `src/collections/Pages/index.ts:86-100` |
| Pages autosaved drafts | Correct; `drafts.autosave: true`, `maxPerDoc: 50` | `src/collections/Pages/index.ts:143-148` |
| Pages preview + live preview | Correct | `src/collections/Pages/index.ts:35-48` |
| Header and Footer globals | Correct; each is only `navItems` (array of `link`, max 6), no versions | `src/globals/Header.ts:6-25`, `src/globals/Footer.ts:6-25` |
| seoPlugin, formBuilderPlugin | Correct; form builder has `fields.payment: false`, admin-only access on forms and submissions | `src/plugins/index.ts:30-78` |
| Order accessToken for guest order lookup | Correct, but it is template code added through `ordersCollectionOverride`, not a plugin feature | `src/plugins/index.ts:90-117`; used at `src/app/(app)/(account)/orders/[id]/page.tsx:58-63` and `src/components/forms/FindOrderForm/sendOrderAccessEmail.ts:24-41` |
| "Seed endpoint" | Partly wrong. Seed logic lives in `src/endpoints/seed/index.ts`, but Payload `endpoints` is an empty array; the seed is exposed as a Next route handler `POST /next/seed` | `src/payload.config.ts:97`; `src/app/(app)/next/seed/route.ts:10-33`; called from `src/components/GettingStarted/SeedButton/index.tsx:45` |
| Route `/` | Exists | `src/app/(app)/page.tsx` |
| Route `/[slug]` | Exists | `src/app/(app)/[slug]/page.tsx` |
| Route `/shop` | Exists (with `layout.tsx`, `loading.tsx`) | `src/app/(app)/shop/page.tsx` |
| Route `/products/[slug]` | Exists | `src/app/(app)/products/[slug]/page.tsx` |
| Route `/checkout` | Exists | `src/app/(app)/checkout/page.tsx` |
| Route `/checkout/confirm-order` | Exists | `src/app/(app)/checkout/confirm-order/page.tsx` |
| Route `/account` | Exists, inside route group `(account)` | `src/app/(app)/(account)/account/page.tsx` |
| Route `/account/addresses` | Exists | `src/app/(app)/(account)/account/addresses/page.tsx` |
| Route `/orders` | Exists, inside `(account)`, redirects guests to `/login` | `src/app/(app)/(account)/orders/page.tsx:19-20` |
| Route `/orders/[id]` | Exists, inside `(account)`; serves both logged-in owners and guests with `email` + `accessToken` query params | `src/app/(app)/(account)/orders/[id]/page.tsx:20-109` |
| Route `/find-order` | Exists | `src/app/(app)/find-order/page.tsx` |
| Change: Mongo adapter | Confirmed `mongooseAdapter` | `src/payload.config.ts:1,58-60`; `.env.example:2` |
| Change: built-in auth + login/create-account/forgot-password/logout routes | Confirmed; all four routes exist. There is no reset-password route, but the Auth provider calls `/api/users/reset-password` | `src/app/(app)/login/page.tsx`, `create-account/page.tsx`, `forgot-password/page.tsx`, `logout/page.tsx`; `src/providers/Auth/index.tsx:43,71,99,121,147,172` |
| Change: in-Next admin | Confirmed; `(payload)` route group | `src/app/(payload)/admin/[[...segments]]/page.tsx` |
| Reject: Code block | The block config is not registered anywhere. Only its renderer is live, as a Lexical JSX converter | `src/blocks/Code/config.ts:3` (no importers); `src/components/RichText/index.tsx:9,22,38` |
| Blocks to keep: Archive, Banner, Call to action, Carousel, Content, Form, Media, Three-item grid | All exist. Export names and slugs differ from the prose names: `Archive`/`archive`, `Banner`/`banner`, `CallToAction`/`cta`, `Carousel`/`carousel`, `Content`/`content`, `FormBlock`/`formBlock`, `MediaBlock`/`mediaBlock`, `ThreeItemGrid`/`threeItemGrid` | `src/blocks/ArchiveBlock/config.ts:10-11`, `Banner/config.ts:9-10`, `CallToAction/config.ts:12-13`, `Carousel/config.ts:3-4`, `Content/config.ts:64-65`, `Form/config.ts:10-11`, `MediaBlock/config.ts:3-4`, `ThreeItemGrid/config.ts:3-4` |
| Heroes high/medium/low impact | Correct; the select also has `none` (default is `lowImpact`) | `src/fields/hero.ts:17-40`; `src/heros/RenderHero.tsx:9-24` |
| Access helpers isAdmin, isDocumentOwner, adminOrPublishedStatus, adminOnlyFieldAccess, customerOnlyFieldAccess | All exist under those names | `src/access/isAdmin.ts:10`, `isDocumentOwner.ts:14`, `adminOrPublishedStatus.ts:5`, `adminOnlyFieldAccess.ts:5`, `customerOnlyFieldAccess.ts:5` |

---

### 4. Adopt / change / reject table

Decision key: **Adopt** = take as-is or near as-is. **Change** = keep the idea or schema,
rewrite for ATELIER's stack (Payload 4 beta on Postgres/Neon, Better Auth via
`@delmaredigital/payload-better-auth`, NYC-MON `apps/admin-vite` on
`@payloadcms/tanstack-start`, `@acme/ui` on Uniwind for web and native). **Reject** = do not carry over.

#### 4.1 Config and plugins

| Path | Decision | Reason (ATELIER) | Citation |
|---|---|---|---|
| `src/payload.config.ts` | Change | Swap `mongooseAdapter` for the Postgres adapter pointed at Neon; drop `admin.components.beforeLogin` and the `getting-started` dashboard widget (in-Next admin only); `admin.user: 'users'` must match whatever collection Better Auth binds to; wire an email adapter (currently commented out) because guest order lookup sends mail; pass `sharp` if image resizing is wanted (it is a dependency but not passed) | `:1,34,36-55,57-60,96,97,104-107`; `package.json:63` |
| `src/payload.config.ts` collections/globals list | Adopt | `[Users, Pages, Categories, Media]` + `[Header, Footer]`; plugin adds the commerce collections | `:57,98` |
| `src/payload.config.ts` Lexical editor features | Adopt | Underline/bold/italic/lists/link (internal link to `pages` only)/indent/table. Consider adding `products` to `enabledCollections` so editorial copy can link products | `:61-95`, `:70` |
| `src/plugins/index.ts` ecommercePlugin | Adopt | Matches the commerce model (products, variants, carts, orders, transactions, addresses). Decide `currencies` explicitly: template defaults to USD only | `:79-130`; sanitizer `:43-46` |
| `src/plugins/index.ts` accessToken override | Change | Keep the field; the hook is fine. Add token expiry or rotation if ATELIER wants links to expire (none exists) | `:90-117` |
| `src/plugins/index.ts` stripeAdapter | Adopt | Same three env vars. Webhook endpoint must be reachable on whichever app mounts the Payload REST API in the NYC-MON topology (NOT VERIFIED where that is) | `:118-126`; `package.json:19` |
| `src/plugins/index.ts` seoPlugin | Change | Keep plugin; replace `generateTitle` suffix "Payload Ecommerce Template" and fix `generateURL`, which builds `/${slug}` for products too, while products live at `/products/[slug]` | `:19-27,30-33`; `src/utilities/generatePreviewPath.ts:4-7` |
| `src/plugins/index.ts` formBuilderPlugin | Adopt | Admin-only access on forms and submissions, payment field off | `:34-78` |

#### 4.2 Collections

| Path | Decision | Reason (ATELIER) | Citation |
|---|---|---|---|
| `src/collections/Products/index.ts` | Adopt | Per-variant gallery fits fabric/finish swatches; related products fits "complete the room"; SEO tab; live preview. Add furniture fields (dimensions, materials, lead time) in ATELIER work, not from the template | `:22-215` |
| `src/collections/Products/index.ts` `defaultPopulate.priceInUSD` | Change | Hard-codes the USD price field name; changes if currencies change | `:51` |
| `src/collections/Pages/index.ts` | Adopt | Hero + 8 blocks + autosave drafts + preview + SEO tab | `:24-149` |
| `src/collections/Pages/hooks/revalidatePage.ts` | Change | Uses Next `revalidatePath`; only valid where the storefront is Next. Products have no equivalent hook, so product edits do not trigger revalidation in the template | `:3,18,28`; `src/collections/Products/index.ts` (no `hooks`) |
| `src/collections/Categories.ts` | Adopt | Public read, admin write, slug field | `:5-30` |
| `src/collections/Media.ts` | Change | `staticDir` on local disk (`public/media`) does not survive serverless deploys; needs a storage adapter. Required `alt` is worth keeping | `:29-32,43-45` |
| `src/collections/Users/index.ts` | Change | Built-in `auth` (`tokenExpiration` 14 days), public create, `roles` select (`admin`/`customer`) with admin-only field access. Under Better Auth the auth block, public create and password flow move to the Better Auth plugin; the `roles` field and the three joins (`orders`, `cart`, `addresses`) still matter because every access helper reads `user.roles` | `:11-90`, `:15`, `:26-28`, `:34-57`, `:58-87` |
| `src/collections/Users/hooks/ensureFirstUserIsAdmin.ts` | Change | First-user-becomes-admin is a dev convenience; with Better Auth, admin provisioning needs its own path. Runs `payload.find` with `limit: 0` on every user create | `:10-27` |

#### 4.3 Globals, blocks, heroes, fields, hooks

| Path | Decision | Reason (ATELIER) | Citation |
|---|---|---|---|
| `src/globals/Header.ts`, `src/globals/Footer.ts` | Adopt | Schema only (navItems). Rendering moves to `@acme/ui` | `Header.ts:6-25`; `Footer.ts:6-25` |
| `src/blocks/*/config.ts` for Archive, Banner, CallToAction, Carousel, Content, Form, MediaBlock, ThreeItemGrid | Adopt | Schemas are adapter-agnostic. ThreeItemGrid is fixed at exactly 3 products | `ArchiveBlock/config.ts:10`; `ThreeItemGrid/config.ts:14-16`; others in section 3 |
| `src/blocks/*/Component*.tsx`, `src/blocks/RenderBlocks.tsx`, `src/blocks/Form/**` field components | Change | Tailwind/shadcn React DOM components; rebuild on `@acme/ui` for web + native. Keep the block-slug to component mapping and form-state logic (`buildInitialFormState.tsx`) | `src/blocks/RenderBlocks.tsx:1-8,26-35` |
| `src/blocks/Code/**` | Reject | Config is unregistered; renderer pulls `prism-react-renderer`. Also remove the `code` converter from RichText | `src/blocks/Code/config.ts:3`; `Component.client.tsx` (prism); `src/components/RichText/index.tsx:9,38`; `package.json:58` |
| `src/fields/hero.ts` | Adopt | The hero schema Pages actually uses | `:12-72`; `src/collections/Pages/index.ts:13` |
| `src/heros/config.ts` | Reject | Duplicate of `src/fields/hero.ts` (differs only in an import path); nothing imports it | `diff` result; no importers |
| `src/heros/{HighImpact,MediumImpact,LowImpact}/index.tsx`, `RenderHero.tsx` | Change | Rebuild in `@acme/ui`; keep the `type` to component map and the `none` case | `src/heros/RenderHero.tsx:9-24` |
| `src/fields/link.ts`, `src/fields/linkGroup.ts` | Adopt | Reusable link field factory used by Header/Footer/hero/CTA | `link.ts:24`; `linkGroup.ts:13` |
| `src/hooks/populatePublishedAt.ts` | Reject | Dead code: nothing imports it. Pages uses an inline field hook on `publishedOn` instead | `:3`; `src/collections/Pages/index.ts:57-76` |

#### 4.4 Access

| Path | Decision | Reason (ATELIER) | Citation |
|---|---|---|---|
| `src/access/utilities.ts` (`checkRole`) | Change | Every helper depends on `user.roles` being an array on `req.user`. Whether `@delmaredigital/payload-better-auth` puts `roles` on `req.user` in that shape is NOT VERIFIED; this is the main integration risk for the whole access bundle | `:3-13` |
| `src/access/isAdmin.ts` | Adopt | Passed to plugin | `:10-16` |
| `src/access/isDocumentOwner.ts` | Adopt | Filters by `customer` = `req.user.id`; with Postgres the id type changes from string to the SQL id type, which is fine for an `equals` query | `:14-31` |
| `src/access/adminOrPublishedStatus.ts` | Adopt | | `:5-15` |
| `src/access/adminOnlyFieldAccess.ts` | Adopt | | `:5-9` |
| `src/access/customerOnlyFieldAccess.ts` | Adopt | | `:5-9` |
| `src/access/adminOnly.ts` | Adopt | Not in the master map but used by Pages, Categories, Media, Users, Header, Footer | `:5-9` |
| `src/access/adminOrSelf.ts` | Adopt | Not in the master map; Users read/update | `:10-24` |
| `src/access/publicAccess.ts` | Change | Only used for `users.create`; that path goes away under Better Auth | `:3`; `src/collections/Users/index.ts:15` |
| `src/access/adminOrCustomerOwner.ts` | Reject | Dead code (no importers); duplicates `isDocumentOwner` | `:5-19` |

#### 4.5 Seed

| Path | Decision | Reason (ATELIER) | Citation |
|---|---|---|---|
| `src/endpoints/seed/index.ts` | Change | Useful as a fixture builder for dev and preview branches (Neon branches). As written it hard-deletes every commerce collection including `orders` and `transactions`, deletes versions, creates `customer@example.com` / `password` through built-in auth, and fetches images from `raw.githubusercontent.com/.../refs/heads/main/...` at runtime. Gate it to non-production, replace demo users with Better Auth users, and ship furniture fixtures with local assets | `:14-28,107-112,115-125,129-142,159-160` |
| `src/endpoints/seed/*.ts` data files, `*.png` | Reject | T-shirt/hat demo content | `product-tshirt.ts`, `product-hat.ts`, `hat-logo.png`, `tshirt-*.png` |
| `src/app/(app)/next/seed/route.ts` | Change | Admin check uses `payload.auth({ headers })` + `checkRole` (`:15-19`); depends on Better Auth session resolution through `payload.auth`, which is NOT VERIFIED. Uses `createPayloadRequest` so the seed runs in one request | `:10-33` |

#### 4.6 App routes, `(app)` group (storefront)

The storefront route group is `src/app/(app)`, not `(frontend)`.

| Path | Decision | Reason (ATELIER) | Citation |
|---|---|---|---|
| `(app)/page.tsx`, `(app)/[slug]/page.tsx` | Adopt (routes) / Change (UI) | Page-builder routes; data loading pattern carries over, JSX moves to `@acme/ui` | files |
| `(app)/shop/{page,layout,loading}.tsx` | Adopt routes / Change UI | Category + search filters via query params | files; `src/components/Search/index.tsx` (`createUrl('/shop', ...)`) |
| `(app)/products/[slug]/page.tsx` | Adopt route / Change UI | Variant selection via search params (`src/components/product/VariantSelector.tsx`) | file |
| `(app)/checkout/page.tsx`, `(app)/checkout/confirm-order/page.tsx` | Adopt routes / Change UI | Stripe Elements styling reads template CSS vars (`src/components/checkout/CheckoutPage.tsx` imports `cssVariables`) | files |
| `(app)/(account)/layout.tsx` | Change | Calls `payload.auth({ headers })` for the nav; needs Better Auth session | `:10-12` |
| `(app)/(account)/account/page.tsx`, `account/addresses/page.tsx`, `orders/page.tsx` | Adopt routes / Change auth + UI | Redirect to `/login` when no user; login route itself is replaced | `account/page.tsx:17-22`; `orders/page.tsx:15-20` |
| `(app)/(account)/orders/[id]/page.tsx` | Adopt (logic) / Change UI | Owner path uses `overrideAccess: false` with `user`; guest path uses `overrideAccess: true` filtered by `id` + `accessToken` (+ `customerEmail`), then re-checks email match. Keep this logic | `:28-41,44-73,89-104` |
| `(app)/find-order/page.tsx` | Adopt route / Change UI | | `:10-20` |
| `(app)/login`, `create-account`, `forgot-password`, `logout` (+ `logout/LogoutPage/index.tsx`) | Reject | Replaced by Better Auth flows | files; `src/providers/Auth/index.tsx` |
| `(app)/next/preview/route.ts`, `next/exit-preview/route.ts` | Change | Draft-mode preview checks `PREVIEW_SECRET` and a Payload user. If the admin lives in `apps/admin-vite`, preview URLs must point at the storefront origin and the user check must accept the Better Auth session (NOT VERIFIED) | `preview/route.ts:15-58` |
| `(app)/next/exit-preview/GET.ts` | Reject | Duplicate `GET` of `route.ts`; Next only serves `route.ts` | `GET.ts:3`; `route.ts:3` |
| `(app)/layout.tsx` | Change | Geist fonts, template providers, AdminBar, LivePreviewListener. Metadata block is commented out | `:3-13,15-40,42-66` |
| `(app)/globals.css`, `favicon.ico` | Reject | Template styling and branding | files |
| `(app)/error.tsx`, `not-found.tsx` | Change | Keep the route boundaries; rebuild UI | files |
| `(app)/robots.ts` | Change | Points at `/sitemap.xml`, but the template has no sitemap route | `:14` |

#### 4.7 App routes, `(payload)` group

| Path | Decision | Reason (ATELIER) | Citation |
|---|---|---|---|
| `(payload)/admin/[[...segments]]/{page,not-found}.tsx`, `admin/importMap.js`, `(payload)/layout.tsx`, `(payload)/custom.css` | Reject | In-Next admin; ATELIER uses NYC-MON `apps/admin-vite` on `@payloadcms/tanstack-start` | files |
| `(payload)/api/[...slug]/route.ts` | Change | REST API (and the Stripe webhook under `/api/payments/stripe/webhooks`) must be mounted by whichever app hosts Payload in the NYC-MON topology. NOT VERIFIED which app that is | file; `package.json:19` |
| `(payload)/api/graphql/route.ts`, `api/graphql-playground/route.ts` | Change | Keep only if a client needs GraphQL; storefront code in the template uses Local API and REST | files |

#### 4.8 Components, providers, utilities

| Path | Decision | Reason (ATELIER) | Citation |
|---|---|---|---|
| `src/components/ui/*` (13 shadcn files), `components.json` | Reject | Replaced by `@acme/ui` | files |
| `src/components/{Cart,checkout,product,addresses,OrderItem,OrderStatus,Price,ProductGridItem,ProductItem,CategoryTabs,CollectionArchive,Grid,layout/search,Search,AccountNav,Message,LoadingSpinner,Link,Media,RichText,RenderParams}` | Change | Port behaviour (cart ops via `EcommerceProvider`, variant URL state, address CRUD, price formatting, Lexical rendering) to `@acme/ui` web + native | e.g. `src/components/product/VariantSelector.tsx`, `src/components/RichText/index.tsx:24-41` |
| `src/components/forms/{LoginForm,CreateAccountForm,ForgotPasswordForm,AccountForm}` | Reject / Change | Login/create/forgot call `/api/users/*` built-in auth endpoints; AccountForm `PATCH`es `/api/users/${id}`. Replace with Better Auth; keep AccountForm's profile-update idea | `AccountForm/index.tsx:43`; `CreateAccountForm/index.tsx:42`; `ForgotPasswordForm/index.tsx:29` |
| `src/components/forms/{AddressForm,CheckoutForm,FindOrderForm}`, `FormError.tsx`, `FormItem.tsx` | Change | Keep logic, rebuild UI | files |
| `src/components/forms/FindOrderForm/sendOrderAccessEmail.ts` | Change | Logs the full email body, including the access-token URL, to stdout (`:52`). Remove that log. Returns `success: true` for no-match and for errors (`:36-38,61-63`), which keeps lookup non-enumerable; keep that. Needs a configured email adapter | `:17-65` |
| `src/components/{Header,Footer,Logo,icons/logo.tsx}` | Change / Reject | Header/Footer read globals through `getCachedGlobal`; keep data fetching, rebuild UI. Logo and icon are Payload branding: reject. Footer reads `COMPANY_NAME`/`SITE_NAME` env | `src/components/Footer/index.tsx:10,19,28`; `src/components/Logo/Logo.tsx:7` |
| `src/components/AdminBar/index.tsx` | Reject | `@payloadcms/admin-bar` targets the in-Next admin session | file; `package.json:25` |
| `src/components/LivePreviewListener/index.tsx` | Change | Live preview needs the admin origin; with `apps/admin-vite` the `serverURL` differs | file |
| `src/components/BeforeLogin`, `src/components/GettingStarted/**` | Reject | In-Next admin customizations | `src/payload.config.ts:34,39-46` |
| `src/providers/index.tsx` | Change | Keep `EcommerceProvider` + `stripeAdapterClient` config; drop template `ThemeProvider`/`HeaderThemeProvider`; replace `AuthProvider` | `:1-49` |
| `src/providers/Auth/index.tsx` | Reject | Built-in auth client (`/api/users/{create,login,logout,me,forgot-password,reset-password}`) | `:43,71,99,121,147,172` |
| `src/providers/{Theme,HeaderTheme,Sonner.tsx}` | Reject | Template theming; `@acme/ui` owns theme and toasts | files |
| `src/cssVariables.js`, `src/fonts/Inter-Bold.ttf`, `tailwind.config.mjs`, `postcss.config.js` | Reject | Template styling | files |
| `src/utilities/{getURL,generateMeta,mergeOpenGraph,generatePreviewPath,getGlobals,formatDateTime,createUrl,deepMerge,toKebabCase,capitaliseFirstLetter,ensureStartsWith,cn}.ts` | Adopt / Change | Small helpers in use. `generatePreviewPath` holds the collection-to-path map (`products` -> `/products`). `cn` is Tailwind-merge specific; drop with shadcn | `src/utilities/generatePreviewPath.ts:4-31` |
| `src/utilities/{getDocument,useClickableCard,useIgnoredEffect}.ts` | Reject | Dead code (no importers) | grep, no importers |
| `src/utilities/canUseDOM.ts` | Change | Used by theme providers and `getURL`; keep only if `getURL` stays | importers: `providers/Theme`, `providers/HeaderTheme`, `utilities/getURL.ts` |
| `src/lib/constants.ts` | Change | Shop sort options; hard-codes `priceInUSD` as a sort key, so it changes with currency config | `:13-18`; importers `app/(app)/shop/layout.tsx`, `components/layout/search/filter/*` |
| `src/payload-types.ts` | Reject (regenerate) | Generated for Mongo: `defaultIDType: string` (`:287`). Postgres generation changes id types; regenerate, do not copy | `:286-288` |

#### 4.9 Tooling, env, tests

| Path | Decision | Reason (ATELIER) | Citation |
|---|---|---|---|
| `package.json` deps | Change | Drop `@payloadcms/db-mongodb`, `@payloadcms/admin-bar`, `@radix-ui/*`, `class-variance-authority`, `tailwind-merge`, `geist`, `next-themes`, `prism-react-renderer`, `embla-carousel-*` (unless `@acme/ui` uses them). `jsonwebtoken`, `qs-esm` and `@payloadcms/email-nodemailer` are listed but nothing in `src/` or `tests/` imports them. Add the Postgres adapter and Better Auth plugin. Replace `workspace:*` with exact beta pins | `package.json:24-67`; mongodb `:26`, admin-bar `:25`, email-nodemailer `:27`, jsonwebtoken `:53`, prism `:58`, qs-esm `:59` |
| `package.json` scripts | Change | `stripe-webhooks` script is useful; `build` uses `payload build` | `:8,19` |
| `.env.example` | Change | `DATABASE_URL` is a Mongo URL (`:2`). `TWITTER_CREATOR`/`TWITTER_SITE` are only read in commented-out code; `PAYLOAD_PUBLIC_SERVER_URL` only in `BeforeLogin`. Keep `PAYLOAD_SECRET`, `NEXT_PUBLIC_SERVER_URL`, `PREVIEW_SECRET`, Stripe trio; add Better Auth and Neon vars | `.env.example:1-18`; `src/app/(app)/layout.tsx:15-21` |
| `test.env` | Adopt | `NODE_OPTIONS` for tests | `:1` |
| `.npmrc` | Reject | `legacy-peer-deps=true` hides peer conflicts | `:1-2` |
| `next.config.ts`, `redirects.ts` | Change | `withPayload`, image patterns for `/api/media/file/**`; IE redirect is obsolete | `next.config.ts:12-47`; `redirects.ts:4-13` |
| `eslint.config.mjs`, `oxfmt.config.ts`, `tsconfig.json`, `.vscode/*`, `.gitignore` | Reject | ATELIER/NYC-MON monorepo has its own tooling (NOT VERIFIED what it is) | files |
| `tests/e2e/frontend.e2e.spec.ts` | Change | 18 scenarios (cart, variants, guest order, find-order, admin price edits, inventory) form a good acceptance list; login steps assume built-in auth forms | `:29-345` |
| `tests/e2e/admin.e2e.spec.ts`, `tests/helpers/login.ts`, `tests/helpers/seedUser.ts` | Reject | In-Next admin + built-in auth (`#field-password`, `dev@payloadcms.com`/`test`) | `login.ts:24`; `seedUser.ts:4-7` |
| `tests/int/api.int.spec.ts`, `vitest.config.mts`, `vitest.setup.ts`, `playwright.config.ts` | Change | Local API smoke test pattern is fine; config paths change | `api.int.spec.ts:8-14` |
| `README.md` | Reject (reference only) | Claims scheduled publish via the jobs queue (`:232-236`) but `payload.config.ts` has no `jobs` config and no collection sets `schedulePublish` (grep found none). Treat README claims as unverified | `README.md:232-236` |

---

### 5. Items in the template the starting map does not mention

- Collections `Users`, `Categories`, `Media` (`src/payload.config.ts:57`).
- Access helpers `adminOnly`, `adminOrSelf`, `publicAccess`, `checkRole`, and dead `adminOrCustomerOwner` (`src/access/*`).
- Guest carts are on by default (`sanitizePluginConfig.ts:59-72`).
- Currency is USD only by default (`sanitizePluginConfig.ts:43-46`; `README.md:200-202`).
- Variants on by default for products (`sanitizePluginConfig.ts:90-94`).
- Plugin `slugMap` option exists for renaming plugin slugs (`packages/plugin-ecommerce/src/types/index.ts`, `EcommercePluginConfig`).
- Dead code to drop: `src/blocks/Code/config.ts`, `src/heros/config.ts`, `src/hooks/populatePublishedAt.ts`, `src/access/adminOrCustomerOwner.ts`, `src/utilities/{getDocument,useClickableCard,useIgnoredEffect}.ts`, `src/app/(app)/next/exit-preview/GET.ts`.
- Security points: access-token URL logged to stdout (`sendOrderAccessEmail.ts:52`); destructive seed reachable by any admin in any environment (`next/seed/route.ts:17-26`; `seed/index.ts:107-112`); no email adapter configured (`payload.config.ts:96`), so what `payload.sendEmail` does without one in 4.0 beta is NOT VERIFIED.

---

### 6. Conflicts with the pinned Payload version

Against **4.0.0-beta.12** (current `beta` dist-tag):
- No version conflict found in metadata. The template's packages are the beta.12 monorepo plus 29 commits; template files are unchanged since the beta.12 tag except the import-map comment. `plugin-ecommerce`, `db-postgres`, `plugin-form-builder` have no source commits after the tag; `payload` has 6 and `plugin-seo` 1 (listed in section 1). None of those were read for impact; NOT VERIFIED.
- `@payloadcms/next@4.0.0-beta.12` peers `next >=16.4.5 <17` (npm); template `next 16.4.6` satisfies it.
- `@payloadcms/plugin-ecommerce@4.0.0-beta.12` peers `react ^19.3.1` / `react-dom ^19.3.1` (npm); template uses 19.3.1. If `@acme/ui` native code renders the plugin's React client (`EcommerceProvider`) inside React Native, the native app's React version must also satisfy `^19.3.1` (NOT VERIFIED what ATELIER native uses).
- Node engine `^24.22.3 || >=26.13.1` for `payload@4.0.0-beta.12` (npm) and the template (`package.json:98`).

Where **4.0.0-beta.6** differs:
- `@payloadcms/next@4.0.0-beta.6` peers `next >=16.4.0 <17`; template moved from `next 16.4.2` to `16.4.6` in #19672 (2026-11-17), which also raised the minimum to 16.4.5.
- `payload@4.0.0-beta.6` engine is `node >=24.22.1`; template raised to `^24.22.3 || >=26.13.1` in #19555 (2026-11-12).
- `@payloadcms/plugin-ecommerce@4.0.0-beta.6` peers `react ^19.0.1 || ^19.1.2 || ^19.2.1`; beta.12 narrows it to `^19.3.1`. Template `react 19.3.1` satisfies both, but on beta.12 a React 19.2.x consumer (for example a native app) would no longer satisfy the peer.
- Seed Lexical data changed `direction: 'ltr'` to `direction: null` in #19630 (2026-11-16). Whether beta.6 validates `direction: null` is NOT VERIFIED.
- `payload-types.ts` was regenerated for beta.9 (#19583), adding `UploadTransforms`; types generated by beta.6 will differ.
- `type: 'slug'` fields (`src/collections/Products/index.ts:209-213`, `Pages/index.ts:133-137`, `Categories.ts:23-28`) exist in both betas: `SlugField` with `type: 'slug'` is at `packages/payload/src/fields/config/types.ts:689-701` at both tag commits (`5ebbdebb` = beta.6, `313d9da8` = beta.12).
- The dashboard `widgets`/`defaultLayout` admin config (`src/payload.config.ts:36-54`) was not checked against beta.6; NOT VERIFIED. It is rejected for ATELIER anyway (in-Next admin only).

Template commits touching `templates/ecommerce` since beta.6 was published (2026-10-29): `8cc10e174` (#19909), `8af56391e` (#19672), `82278cdb0` (#19630), `911587c21` (#19583), `94372c8ed` (#19555).

## 8. Design pack (Web Designer Pro)

Read-only sources, checked 2026-11-28:

- Installed skill: `~/.claude/skills/web-designer-pro` (390-line `SKILL.md`).
- Original download: `~/Downloads/Web Designer Pro/` (`README.md`, `START HERE.txt`, `install.mjs`, `AGENTS.md`, `CLAUDE.md`, `web-designer-pro/`) and `~/Downloads/web-designer-pro.zip` (103 entries).
- `diff -rq --exclude=node_modules --exclude=.DS_Store "~/Downloads/Web Designer Pro/web-designer-pro" ~/.claude/skills/web-designer-pro` reports no differences. The installed copy is the shipped copy.

Contents:

| Kind | Files |
| --- | --- |
| References (16) | `references/app.md`, `color.md`, `copy.md`, `critique.md`, `directions.md`, `finish.md`, `imagery.md`, `kits.md`, `layout.md`, `motion-craft.md`, `motion.md`, `platforms.md`, `redesign.md`, `slop.md`, `stacks.md`, `type.md` |
| Kits (5 HTML, 10 screenshots, 4 images) | `assets/kits/aura-components.html`, `aura-landing.html`, `dashboard.html`, `poster-pages.html`, `serif-sections.html`; `assets/kits/shots/*.webp`; `assets/kits/img/{cover,desk,figure,portrait}.webp` |
| Fonts | 38 `.woff2` files in `assets/fonts/` (Arimo, Cantarell, Carlito, Cousine, DejaVu, Inconsolata, Selawik, Tinos, Ubuntu) with `LICENSES.md` and `LICENSE-selawik.txt` |
| Scripts (9 + 3 libs) | `scripts/cutout.swift`, `doctor.mjs`, `fallback.mjs`, `filmstrip.mjs`, `history.mjs`, `image.mjs`, `matrix.mjs`, `record.mjs`, `shoot.mjs`; `scripts/lib/browser.mjs`, `inpage.js`, `target.mjs` |
| Runtime | `package.json` depends on `playwright-core ^1.55.0` only; `node_modules/playwright-core` is present in the installed copy |

Missing scripts: none. Every script `SKILL.md` names (`doctor.mjs` at `:81`, `image.mjs` at `:104`, `history.mjs` at `:145`, `:203`, `:345`, `shoot.mjs` at `:193`, `:291-292`, `fallback.mjs` at `:251`, `matrix.mjs` at `:293`, `filmstrip.mjs` at `:294`, `record.mjs` at `:295`, `cutout.swift`) exists, and every relative import in the scripts resolves to `scripts/lib/{browser,target}.mjs`, which exist. Every `references/*.md` file that `SKILL.md` or another reference names exists.

What the installer expects (`install.mjs`): Node 18 or newer (`major < 18` exits); it copies `web-designer-pro/` to `~/.claude/skills/web-designer-pro` and/or `~/.agents/skills/web-designer-pro`, skipping `node_modules`, then runs `scripts/doctor.mjs --fix`, which must pass. The pack keeps per-user history in `~/.web-designer/history.md` (`README.md`, "Good to know").

Limits for ATELIER (from `README.md` and `SKILL.md`): it is a web skill (HTML, React, Next.js, Tailwind, Vue, Svelte, Astro); image generation goes through Codex on a ChatGPT plan (`SKILL.md:104-110`), otherwise it designs without photos; its render, matrix and filmstrip checks need a local Chrome, Edge or the Chromium it fetches. W1 uses its method and critique on native screens and never pastes its kit HTML into React Native (prompt W1). Nothing from the pack goes into this repo.

## 9. Screens, routes, modals and components

Fates: **restyled** (kept, re-skinned for ATELIER), **replaced**, **labs** (kept behind the `labs` flag, decision 2), **removed**.

Routes (`apps/mobile/app`, `apps/web/app`):

| Route / file | Renders | Fate | Reason |
| --- | --- | --- | --- |
| `/`: `apps/mobile/app/index.tsx`, `apps/web/app/page.tsx` | `ShowcaseScreen` (gallery of the four demos, Kinetrell reveal) | labs, moved to `/labs` | `/` becomes Shop home (item 4). The Kinetrell reveal (`ShowcaseReveal.*`) is the reference for W1's staggered reveal recipe. |
| `/native`: `apps/mobile/app/native.tsx`, `apps/web/app/native/page.tsx` | `NativeScreen`: list, search, detail, inspector `BottomSheet` (`NativeScreen.tsx:108`) | labs | Budget and verify scripts are keyed to it (decision 2). |
| `/hybrid`: `hybrid.tsx`, `hybrid/page.tsx` | `HybridScreen`: native controls driving a Rive artboard | labs | Rive verification target (`tooling/verify-rive-assets.mjs`). |
| `/game`: `game.tsx`, `game/page.tsx` | `GameScreen`: Pulse Catch game, Rive HUD | labs | Same. The game has no place in a store. |
| `/immersive`: `immersive.tsx`, `immersive/page.tsx` | `ImmersiveScreen`: Viro orbit, Skia WASM canvas, `enterImmersive` | labs | Viro and headset verification target; the Showroom (W7) reuses `packages/spatial` and `apps/mobile/src/xr/*`, not this screen. |
| `+not-found.tsx`, `apps/web/app/not-found.tsx` | Redirect to `/` | restyled | ATELIER gets a designed not-found page with search and a way home. |
| `apps/mobile/app/_layout.tsx` | Stack inside `AppShell`, forced dark | replaced | `NativeTabs` root plus stacks per tab (items 1, 2). |
| `apps/web/app/layout.tsx`, `Document.tsx`, `fonts.ts` | Next root, `AppShell`, Archivo Black + Space Grotesk | restyled | Shell replaced; fonts replaced in W1 (two families at most). |

Shell and modals:

| Item | Where | Fate | Reason |
| --- | --- | --- | --- |
| `AppShell` (JS rail, JS bottom bar, header) | `packages/app/screens/AppShell.tsx` | replaced | Item 1. Placement logic kept. |
| Navigation menu `Modal` | `AppShell.tsx:190-213` | replaced | Left drawer (W2). |
| Camera Lab overlay `Modal` + Scan button | `packages/camera/lab-ui.tsx:78`, `AppShell.tsx:74-88`, `:214` | labs | Object detection demo; room capture (W7) uses VisionCamera frames through its own screen. |
| Inspector `BottomSheet` on `/native` | `NativeScreen.tsx:108-110` | labs | Stays with its screen. |
| `ScreenFrame`, `Panel`, `ActionButton` | `packages/app/screens/parts.tsx` | labs | Demo framing only. |
| Demo stores | `packages/app/state.ts:5-67` (`useWorkspaceStore`, `useSignalStore`, `usePulseStore`, `useGameModeStore`, `useOrbitStore`, `useCameraLabStore`) | labs | Move with the lab screens; ATELIER stores are new. |
| Pulse Catch logic | `packages/app/game/pulse-catch.ts` (+ test) | labs | |
| Workspace layout resolver | `packages/app/screens/workspace-layout.ts` (+ test) | restyled | Generic list/detail/inspector split, usable for the admin-like staff views and Inbox. |

`packages/ui` (413 tracked non-story files, including tests and configs, plus 81 stories; `git ls-files packages/ui`):

| Group | Files | Fate | Reason |
| --- | --- | --- | --- |
| Native-control wrappers on `@expo/ui` | `BottomSheet.tsx`, `Checkbox(.web).tsx`, `Collapsible.*`, `FieldGroup.*`, `List.*`, `Menu.*`, `NativeSlot.*`, `SegmentedControl.*`, `Select.*`, `Slider.*` (incl. `Slider.android.tsx`), `Switch.*` | restyled | Already native on device (law 7); W3 maps tokens to Material roles and SwiftUI styles. |
| Forms and content | `Button`, `IconButton`, `LinkButton`, `CopyButton`, `TextField`, `Textarea`, `FormField`, `form.tsx`, `SearchBar`, `FilterBar`, `Pagination`, `Heading`, `Text`, `Image`, `Lightbox`, `Badge`, `Banner`, `Card`, `EditorialCard`, `EmptyState`, `ErrorMessage`, `LoadingSkeleton`, `KeyValueList`, `DataTable`, `StatusRow`, `Timestamp`, `Toast`, `ToastCard`, `notify*`, `Dialog`, `ResponsiveDialog`, `ConfirmDestructive`, `Modal`, `Toolbar`, `Avatar.*`, `MaskedValue`, `DropZone.*`, `AuthProviderButton` | restyled | Storefront, checkout, account and the model console need them; each loses the `district` tone prop (below). `DropZone` feeds the W5 upload console. `AuthProviderButton` is reused by Better Auth sign-in. |
| Layout and adaptivity | `adaptive-panes/*`, `adaptive-navigation.ts`, `use-adaptive-navigation-placement.*`, `reserved-regions*`, `device-capabilities*`, `use-size-class.*`, `size-class.constants.ts`, `use-layout-size.ts`, `use-safe-insets.*`, `SafeArea.*`, `layout/Container.tsx`, `keyboard-aware.*`, `VirtualList.*`, `use-instance-store.ts` | restyled (logic kept) | Posture and foldable logic (item 1); `useInstanceStore` is law 3's store. |
| `TabBar.tsx`, `TabBarAccessory.tsx` | JS tab bar | replaced | `NativeTabs` (item 2). |
| Motion and platform helpers | `motion.tsx`, `press-scale.*`, `haptics.*`, `a11y.*`, `html/*`, `tw.tsx`, `paste-wrapper.*`, `icons.*`, `dropdown.ts`, `radio-group.ts`, `select-look.ts`, `control-look.ts`, `surface-look.ts`, `type-scale.ts`, `avatar-look.ts` | restyled | Shared infrastructure. |
| Audio | `audio/*` (AudioPlayer, VoiceRecorder, Waveform) | restyled | Voice notes in Inbox are possible; otherwise unused. Keep, not wired. |
| GPU, three, Skia WASM | `gpu/*`, `three/ThreeCanvas.tsx`, `three/load-three.ts`, `three/surface.*`, `three/pointer.ts`, `skia-wasm/*` | restyled | Configurator and showroom renderer base (W7). |
| `three/HolographicTerrain.tsx`, `three/terrain/*` | Neon terrain scene | labs | Demo scene. |
| NeonBlade look | `neon/*`, `cards/*` (BeamFrame, NotchFrame, NeonCheckbox, NeonSwitch, CardSlider), `text-effects/*` (Glitch, NeonGlow, Outline, Blur), `cursors/*`, `future/*` (CircuitButton, GridCard), `elements/*` (AccentFrame, Timeline), `backgrounds/*`, `progress/{Rain,Turbine,Arrow}Loader`, `NightScope.tsx`, `YearGrid.tsx`, `NotificationPreview.tsx`, `Checklist.tsx` | labs | The neon, corner-cut vocabulary contradicts the warm editorial art direction (prompt §1a). Kept for the lab screens and Storybook; never imported by ATELIER screens. `CardSlider` mechanics and `progress/ProgressBar`, `CircularProgress` may be restyled and promoted if W1 needs them. |
| Charts | `charts/*` (Neon Bar/Donut/Line/Sparkline, StatCard, Skia canvases) | labs | Merchant metrics are out of scope for v1; the Skia canvases are reusable later. |
| `district/*` | `District` type, district tones and themes | removed | NYC-MON world names (law 11); 173 files under `packages/ui` match `district` (`git grep -c district -- packages/ui`). Replaced by neutral tone names in the token rewrite. |
| `admin/*` | `admin/index.ts`, `admin-entry.test.ts` | restyled | Entry for admin-side components; the model console UI from NYC-MON lands next to it. |
| Stories | 81 `*.stories.tsx` | restyled | Follow their components; stories for labs components move under a Labs story group. |

Other packages: `packages/spatial` (Viro, Rive panels, fork layout) restyled and extended in W7, with `OrbitLabScene.tsx` going to labs; `packages/camera` labs (object detector) except `native-session.tsx`, which W7 can reuse for frames; `packages/assets/rive*` labs (the four `.riv` files are lab artboards); `packages/theme` restyled, see law 11 below; `apps/storybook` restyled.

## 10. Dependencies to add

Read on 2026-11-28. Every npm fact below comes from `npm view` run that day with `source /Volumes/QNX/work/uss-env.sh` first; nothing was installed. Raw output for each package is saved under (audit scratch files, not committed).

Target stack: react-native 0.88.1, react 19.3.0, expo 58.1.0, react-native-nitro-modules 1.0.0-alpha.nightly.138.g43e09c161101, next 16.4.6, node >=24.15. Payload target updated to 4.0.0-beta.12 (scope note from the coordinating agent). Owner rule Q15: pin the newest version on each package's `latest` tag, or on `next` where the current line is prerelease-only.

### Commands

```sh
source /Volumes/QNX/work/uss-env.sh
npm view <pkg> version dist-tags peerDependencies peerDependenciesMeta engines time.modified --json
npm view <pkg>@<latest> dependencies --json
npm view @delmaredigital/payload-better-auth@0.40.0-next.2 peerDependencies peerDependenciesMeta engines dependencies --json
npm view <pkg> versions --json            # expo-notifications, expo-device, better-auth family
curl -s https://cdn.jsdelivr.net/npm/expo@58.1.0/bundledNativeModules.json
curl -s https://data.jsdelivr.com/v1/packages/npm/<pkg>@<ver>   # file listing (config plugin present?)
curl -s https://cdn.jsdelivr.net/npm/<pkg>@<ver>/package.json   # codegenConfig, any "nitro" string
curl -s https://cdn.jsdelivr.net/npm/stripe@23.2.0/esm/apiVersion.js
```

Semver checks ran on a local semver 7.8.6 install:

```sh
node -e "const s=require('semver'); s.satisfies(v, range); s.satisfies(v, range, {includePrerelease:true}); s.maxSatisfying(versions, range)"
```

Results of those checks are quoted inline as `satisfies(v, range) => true/false`.

### Nitro 1.0 alpha, all packages

No package in this item declares `react-native-nitro-modules` in `dependencies` or `peerDependencies`. Evidence: `grep -l -i nitro npmv/*.json` matched nothing, the `dependencies` dumps below list no nitro package, and the published `package.json` of each native package (fishjam RN client, fishjam webrtc, react-native-purchases, react-native-purchases-ui, @stripe/stripe-react-native) contains no "nitro" string. So none of them adds a second copy of Nitro, and the alpha prerelease question does not arise. For the record: `satisfies('1.0.0-alpha.nightly.138.g43e09c161101', '^0.29.0') => false` with or without includePrerelease, and `'>=0.29'` => false by default, true only with includePrerelease.

### Table

Verdict key: ACCEPTS, REJECTS (range quoted), NO PEER (no peer on that package declared).

| package | latest (dist-tags) | pin | peers (latest) | RN 0.88.1 | React 19.3 | Expo 58 | Nitro 1.0α | source |
|---|---|---|---|---|---|---|---|---|
| @fishjam-cloud/react-native-client | 0.31.2 (`latest` 0.31.2, `rc` 0.30.2-rc.0) | 0.31.2 | expo `*`, react `*`, react-native `*`, react-native-get-random-values `1.11.0`, @fishjam-cloud/react-native-webrtc `0.31.2` | ACCEPTS `*` | ACCEPTS `*` | ACCEPTS `*` | no dependency | npm view; https://fishjam.swmansion.com/docs/tutorials/react-native-quick-start (2026-11-28) |
| @fishjam-cloud/react-native-webrtc | 0.31.2 (`latest` 0.31.2, `rc` 0.30.0-rc.0) | 0.31.2 (exact peer of the RN client; also a direct dependency of it) | react-native `*` | ACCEPTS `*` | NO PEER | NO PEER | no dependency | npm view; README on jsdelivr |
| react-native-get-random-values | (peer of fishjam) | 1.11.0 (fishjam pins it exactly) | react-native `>=0.56` | ACCEPTS | NO PEER | NO PEER | no dependency | `npm view react-native-get-random-values@1.11.0 peerDependencies` |
| @fishjam-cloud/react-client | 0.31.2 (`latest` 0.31.2, `rc` 0.30.2-rc.0) | 0.31.2 | react `^19.1.0` | NO PEER | ACCEPTS `^19.1.0` | NO PEER | no dependency | npm view; https://fishjam.swmansion.com/docs/tutorials/react-quick-start (2026-11-28) |
| @fishjam-cloud/js-server-sdk | 0.32.2 (`latest` 0.32.2, `rc` 0.29.0-rc.2) | 0.32.2 | @google/genai `^1.0.0` (optional); engines node `>=18` | n/a (server) | n/a | n/a | no dependency | npm view; `gh api repos/fishjam-cloud/js-server-sdk/readme` |
| react-native-purchases | 12.0.0 (`latest` 12.0.0, `next` 8.9.1-vc-beta.1, `hotfix` 10.16.1) | 12.0.0 (see blocker B1) | react `>= 16.6.3`, react-native `>= 0.88.0`, react-native-web `*` (optional) | ACCEPTS `>= 0.88.0` | ACCEPTS | NO PEER (README: "Expo SDK 58 or later") | no dependency | npm view; README at cdn.jsdelivr.net/npm/react-native-purchases@12.0.0/README.md |
| react-native-purchases-ui | 12.0.0 (`latest` 12.0.0) | 12.0.0 | react `*`, react-native `>= 0.88.0`, react-native-web `*` (optional), react-native-purchases `12.0.0` | ACCEPTS | ACCEPTS | NO PEER | no dependency | npm view |
| @revenuecat/purchases-js | 1.79.0 (`latest` 1.79.0) | 1.79.0 | none; no dependencies | NO PEER | NO PEER | NO PEER | no dependency | npm view; https://www.revenuecat.com/docs/web/web-billing/web-sdk (2026-11-28) |
| stripe | 23.2.0 (`latest` 23.2.0, `public-preview` 23.3.0-beta.1, `private-preview` 23.3.0-alpha.1) | 23.2.0 | @types/node `>=20` (optional); engines node `>=20` | n/a (server) | n/a | n/a | no dependency | npm view; `ApiVersion = '2026-11-18.endive'` in esm/apiVersion.js |
| @stripe/stripe-react-native | 0.85.1 (`latest` 0.85.1) | 0.85.1 (see note N2) | expo `>=46.0.9` (optional), react `*`, react-native `>=0.75.0`, react-native-webview `*` (optional) | ACCEPTS `>=0.75.0` | ACCEPTS `*` | ACCEPTS `>=46.0.9` | no dependency | npm view; jsdelivr package.json (has `codegenConfig`, ships `app.plugin.js`) |
| @stripe/stripe-js | 10.4.0 (`latest` 10.4.0, `rc` 10.0.0-rc.4) | 10.4.0 | none; engines node `>=12.16` | n/a | NO PEER | n/a | no dependency | npm view |
| @stripe/react-stripe-js | 7.1.0 (`latest` 7.1.0, `rc` 7.0.0-rc.2) | 7.1.0 | react `>=16.8.0 <20.0.0`, react-dom `>=16.8.0 <20.0.0`, @stripe/stripe-js `>=10.3.0 <11.0.0` | n/a | ACCEPTS | n/a | no dependency | npm view |
| better-auth | 1.7.29 (`latest` 1.7.29, `beta` 1.8.0-beta.12, published 2026-11-28T16:30:57Z) | 1.7.29 (NYC-MON: 1.7.28) | react `^18.0.0 \|\| ^19.0.0` (opt), react-dom same, next `^14.0.0 \|\| ^15.0.0 \|\| ^16.0.0` (opt), others optional | NO PEER | ACCEPTS | NO PEER | no dependency | npm view; https://better-auth.com/docs/integrations/expo (2026-11-28) |
| @better-auth/passkey | 1.7.29 (`latest` 1.7.29) | 1.7.29 (NYC-MON: 1.7.28) | better-auth `^1.7.29`, @better-auth/core `^1.7.29`, better-call `~1.4.5`, nanostores `^1.0.1`, @better-auth/utils `^0.4.2 \|\| ^0.5.0`, @better-fetch/fetch `1.3.3` | NO PEER | NO PEER | NO PEER | no dependency | npm view |
| @better-auth/expo | 1.7.29 (`latest` 1.7.29) | 1.7.29 | better-auth `^1.7.29`, @better-auth/core `^1.7.29`, better-call `~1.4.5`; optional expo-linking `>=7.0.0`, expo-network `>=8.0.7`, expo-constants `>=17.0.0`, expo-web-browser `>=14.0.0`, expo-secure-store `>=12.5.0` | NO PEER | NO PEER | NO PEER on expo; Expo 58 bundles expo-linking ~58.0.17, expo-network ~58.0.6, expo-constants ~58.0.16, expo-web-browser ~58.1.0, expo-secure-store ~58.0.3, all inside the `>=` ranges | no dependency | npm view; bundledNativeModules.json; better-auth Expo docs |
| @delmaredigital/payload-better-auth | 0.14.2 on `latest`; `next` 0.40.0-next.2 | 0.40.0-next.2 (`next` tag; `latest` 0.14.2 peers `payload >=3.90.0 <4`, which REJECTS 4.0.0-beta.12) | next `>=16.4.1 <17` (opt), react `>=19.2.1 <20`, payload / @payloadcms/ui / @payloadcms/next `>=4.0.0-beta.0 <4.0.0-canary.0 \|\| >=4.0.0-canary.37 <5`, better-auth `>=1.7.7 <2`, @better-auth/passkey and @better-auth/api-key `>=1.7.7 <2` (opt); engines node `>=24.22.1`; deps drizzle-orm `0.45.2`, qrcode.react `^4.2.0` | n/a (server) | ACCEPTS `>=19.2.1 <20` | n/a | no dependency | `npm view @delmaredigital/payload-better-auth@0.40.0-next.2 ...` |
| expo-notifications | 58.1.10 (`latest` 58.1.10, `next` 58.1.4, `sdk-57` 57.0.26) | 58.1.10 (Expo 58.1.0 bundledNativeModules: `~58.1.10`) | expo `*`, react `*`, react-native `*` | ACCEPTS | ACCEPTS | ACCEPTS | no dependency | npm view; bundledNativeModules.json |
| expo-device | 58.0.5 (`latest` 58.0.5, `next` 58.0.5) | 58.0.5 (bundled `~58.0.5`) | expo `*` | NO PEER | NO PEER | ACCEPTS | no dependency | npm view; bundledNativeModules.json |
| expo-server-sdk | 8.0.0 (`latest` 8.0.0) | 8.0.0 | none; engines node `>=22.12.0` | n/a (server) | n/a | n/a | no dependency | npm view |
| resend | 6.41.0 (`latest` 6.41.0; several `preview-*` tags) | 6.41.0 (NYC-MON: 6.39.0) | @react-email/render `*` (optional); engines node `>=20` | n/a (server) | n/a | n/a | no dependency | npm view; https://resend.com/docs/send-with-nodejs (2026-11-28) |
| @react-email/components (optional) | 1.0.12 (`latest` 1.0.12) | 1.0.12 if used | react `^18.0 \|\| ^19.0 \|\| ^19.0.0-rc`; engines node `>=20.0.0` | n/a | ACCEPTS | n/a | no dependency | npm view; Resend docs do not name this package (React Email is optional there) |

SDK 58 version lists from `npm view <pkg> versions --json`:
- expo-notifications 58.x: 58.0.0 to 58.0.11, 58.1.0 to 58.1.10 (plus 58.0.0 canaries). Newest: 58.1.10.
- expo-device 58.x: 58.0.0 to 58.0.5 (plus canaries). Newest: 58.0.5.

Semver results used above (semver 7.8.6, default options unless stated):
- `satisfies('0.88.1', '>= 0.88.0') => true`, `'>=0.75.0' => true`, `'>=0.60.0' => true`
- `satisfies('19.3.0', '^19.1.0') => true`, `'>=16.8.0 <20.0.0' => true`, `'>=19.2.1 <20' => true`, `'^18.0 || ^19.0 || ^19.0.0-rc' => true`
- `satisfies('58.1.0', '>=46.0.9') => true`; `satisfies('16.4.6', '>=16.4.1 <17') => true`
- `satisfies('4.0.0-beta.12', '>=4.0.0-beta.0 <4.0.0-canary.0 || >=4.0.0-canary.37 <5') => true` (same as beta.6); `satisfies('4.0.0-beta.12', '>=3.90.0 <4') => false`
- `maxSatisfying(versions, '>=1.7.7 <2')` is 1.7.29 for better-auth, @better-auth/passkey and @better-auth/expo; 1.8.0-beta.12 is excluded by default.
- `satisfies('1.7.28', '^1.7.29') => false`
- `satisfies('24.15.0', '>=24.22.1') => false`

### Native packages and Expo config plugins

- Fishjam RN client 0.31.2 ships `app.plugin.js` (`module.exports = require('./plugin/build/withFishjam')`). Its README documents plugin options for Android VoIP (FCM, needs `android.googleServicesFile`) and call timeouts. The quick-start page itself shows no `plugins` entry, only camera and microphone permissions in app.json.
- The RN client depends on `@fishjam-cloud/react-native-webrtc` 0.31.2, Fishjam's fork of react-native-webrtc (README: "M124 (Fishjam fork)", iOS pod `FishjamWebRTC`, "replaces `JitsiWebRTC`"). It does not depend on upstream `react-native-webrtc` (latest 155.0.1). Installing upstream react-native-webrtc as well would put two WebRTC native builds in the app. Do not add it.
- The fork's package.json has no `codegenConfig`; react-native-purchases 12 and -ui 12 have none either. @stripe/stripe-react-native 0.85.1 has `codegenConfig` (Fabric components) and ships `app.plugin.js`. No package here states old-architecture-only in what I read. Whether the Fishjam fork and RevenueCat modules run as TurboModules or through the interop layer on RN 0.88.1 is NOT VERIFIED.

### Blockers and flags

- **B1. react-native-purchases 12 is SPM-only on iOS.** Its README says the SDK "installs through Swift Package Manager (SPM) only; CocoaPods isn't supported", that in Expo apps "SPM needs Expo SDK 58 or later, where Expo's SPM support is a preview", and "If a native dependency in your app still needs CocoaPods, use version 11 of this SDK". The Fishjam fork pulls `FishjamWebRTC` from CocoaPods (its README), and @stripe/stripe-react-native ships a podspec plus `stripe_spm.rb`. Whether Expo 58's SPM preview lets an SPM-only RevenueCat sit next to CocoaPods-based Fishjam in one iOS build is NOT VERIFIED. The README links "Keeping other pods", which suggests mixing is supported, but I did not read that page. If it fails, the fallback is react-native-purchases 11.x, whose peers I did not check (NOT VERIFIED).
- **B2. Node engine floor.** @delmaredigital/payload-better-auth 0.40.0-next.2 declares `engines.node ">=24.22.1"`. The starter's `node >=24.15` floor lets 24.15 through, and `satisfies('24.15.0', '>=24.22.1') => false`. Raise the floor to >=24.22.1 (0.40.0-next.0 declares the same).
- **N1. better-auth family has to move together.** @better-auth/passkey 1.7.29 and @better-auth/expo 1.7.29 peer `better-auth ^1.7.29` and `@better-auth/core ^1.7.29`. Mixing them with NYC-MON's 1.7.28 core fails: `satisfies('1.7.28', '^1.7.29') => false`. Pin all better-auth packages at 1.7.29, or all at 1.7.28 as NYC-MON does. 1.7.29 was published 2026-11-28T16:30:57Z, the day of this audit. NYC-MON also patches `@better-auth/core@1.7.28` and `@delmaredigital/payload-better-auth@0.40.0-next.0` (`~/nyc-mon/pnpm-workspace.yaml` lines 346-347). Those patches will not apply to 1.7.29 or 0.40.0-next.2 without a rebase; their content was not checked.
- **N2. Stripe RN versus Expo's bundled version.** Expo 58.1.0's bundledNativeModules.json lists `"@stripe/stripe-react-native": "0.81.0"`, so `expo install` picks 0.81.0 and `expo doctor` will probably flag 0.85.1 (doctor behaviour NOT VERIFIED). Q15 says 0.85.1. Its peers accept the stack either way.
- **N3. payload-better-auth `latest` is the wrong line.** `latest` is 0.14.2, which peers `payload ">=3.90.0 <4"` and so REJECTS Payload 4. Only the `next` tag (0.40.0-next.2) accepts 4.0.0-beta.12.
- **N4. No React Native version conflicts.** Every RN peer range accepts 0.88.1. react-native-purchases and -ui set the floor at `>= 0.88.0`, so this stack is the oldest RN they support.
- **N5. Stripe API version.** stripe 23.2.0 pins `ApiVersion = '2026-11-18.endive'` (`ApiMajorVersion = 'endive'`), from `cdn.jsdelivr.net/npm/stripe@23.2.0/esm/apiVersion.js`.

### Not verified

- docs.fishjam.io refused the connection on 2026-11-28 (WebFetch: `connect ECONNREFUSED 167.206.37.145:443`; curl status 000). Package names come from the Fishjam docs at fishjam.swmansion.com (linked from the `fishjam-cloud/web-client-sdk` README, docs labelled "Version: 0.31.0") and from the js-server-sdk README.
- Stripe and Expo push vendor docs pages were not fetched. Package names for those come from npm and from Expo's bundledNativeModules.json.
- New-architecture behaviour of the Fishjam fork and RevenueCat on RN 0.88.1, react-native-purchases 11.x peers, and the RevenueCat "Keeping other pods" page.

## 11. Outdated table (repo-wide)

Commands, run 2026-11-28 in the clone after `pnpm install --frozen-lockfile`: `pnpm outdated -r --format json`; `npx expo install --check` in `apps/mobile`; `node -e` over `expo/bundledNativeModules.json`; `npm view <pkg> dist-tags` and `peerDependencies` for each row.

Newest Expo SDK: `npm view expo dist-tags` gives `latest: 58.1.0` (what the starter has), `next: 58.0.11`, `canary: 59.0.0-canary-20261127…`. No stable SDK newer than 58 is published, so the SDK stays.

| Package | Current | Newest (`latest`) | Expo-managed (SDK 58 bundles) | Risk, cited |
| --- | --- | --- | --- | --- |
| `@expo/metro-runtime` | 58.0.14 installed | 58.0.17 | yes, `~58.0.17` | `expo install --check` reports it outdated. Cause: the catalog says 58.0.17 but `pnpm-workspace.yaml` `overrides` forces 58.0.14. Fix the override, not just the catalog. |
| `react`, `react-dom` | 19.3.0 | 19.3.1 | excluded from the check (`expo.install.exclude`, `apps/mobile/package.json:89`); SDK 58 bundles 19.3.0 | Overrides pin 19.3.0 for every importer; bump catalog and overrides together. |
| `react-native-gesture-handler` | 3.3.0 | 3.5.0 | yes, `~3.3.0` | Peers `react: *`, `react-native: *`. Above Expo's bundled range. |
| `react-native-reanimated` | 4.7.1 | 4.8.0 | yes, `4.7.1` | 4.8.0 peers `react-native-worklets 0.14.x` and RN `0.87-0.89`: must move with worklets. |
| `react-native-worklets` | 0.13.0 | 0.14.0 | yes, `0.13.0` | 0.14.0 peers RN `0.87-0.89`. Skia 3.13.1 (`>=0.7.0`), WebGPU 0.26.0 (`>=0.7.2`) and vision-camera-worklets 5.2.5 (`*`) accept it. `expo-modules-core` already warns on worklets (`pnpm-workspace.yaml` comment). |
| `react-native-keyboard-controller` | 1.22.7 | 1.24.0 | yes, `1.22.7` | Peers reanimated `>=3.0.0`. |
| `react-native-svg` | 15.16.0 | 15.16.1 | yes, `15.16.0` | Patch. |
| `@legendapp/list` | 3.9.1 | 3.9.2 | no | Patch. |
| `lucide-react`, `lucide-react-native` | 1.81.0 | 1.82.0 | no | Minor. |
| `eslint` | 9.39.5 | 10.16.0 | no | Catalog comment says the eslint plugins cap at `^9`; `typescript-eslint` 8.74.0 now accepts `^10.0.0` and `eslint-plugin-react-hooks` 7.1.1 accepts `^10.0.0`. eslint-plugin-import, -react and -jsx-a11y NOT VERIFIED. |
| `typescript` | 6.0.3 | 7.0.2 | no | Blocked: `typescript-eslint` 8.74.0 peers `typescript >=4.8.4 <6.1.0`. |
| `react-native-nitro-modules`, `nitro-core` | `1.0.0-alpha.nightly.138.g43e09c161101` | same on `alpha-nightly`; `latest` is 0.37.2 | no | Already the newest V1 alpha. |
| `react-native-audio-api` | `1.1.0-nightly-80b51a1-20261127` | `audio-api-nightly` is `1.1.0-nightly-80b51a1-20261128`; `latest` 1.0.1 | no | The catalog comment says the nightly changed the recorder API once; a bump needs the recorder checked. |
| Git and vendored pins (`kinetrell`, `@rive-app/react-native`, `react-native-vision-camera*`, `react-native-nitro-image`, `react-native-fast-tflite`, `@reactvision/react-viro`, `nitro-canvas-in-Vision`) | fork commits and tarballs | npm `latest`: rive 0.5.20, vision-camera 5.2.5, nitro-image 0.15.2, fast-tflite 3.0.1, react-viro 3.3.0; kinetrell is not on npm | no | Each fork already ports the npm `latest` to Nitro V1 (catalog comments); `pnpm outdated` does not report git pins. Other lanes own these. |

Everything else `pnpm outdated` checked is current. Packages W4–W9 add are in item 10.

## Law 11: NYC-MON product text in the starter

Search: `git grep -n -i -E "nyc-?mon|nycmon|\bmons?\b|\bcanon\b|guardian|age gate|alexa|daylit|district|borough|valdrada|callah" -- ':!vendor' ':!pnpm-lock.yaml'` at `f3fe42d`, plus `hlynk|h-lynk|signage|concrete-`.

| Location | What | Action in W0 |
| --- | --- | --- |
| `docs/DESIGN_SYSTEM.md:1` | Title "NYC-MON design system: daylit proposal"; the whole file describes the NYC-MON palette, H-Lynk chrome and `docs/canon/DECISIONS.md` inputs (`:5`) | Rewrite for ATELIER. `packages/theme/contrast.test.ts` checks it against `contrast.ts` (`docs/SOURCE_PROVENANCE.md:38`), so rewrite both together. |
| `docs/design/CONTRAST.md:1` | "NYC-MON contrast table", daylit and district findings | Regenerate from the new tokens (W3 asks for `docs/design/CONTRAST.md`). |
| `packages/theme/tokens.ts:3`, `:16`, `:73`, `:83-84`, `:104`, `:242`, `:435` | "Brand: NYC Mon. Knicks orange…", colours sampled from `nyc-mon-logo.png`, NYC sidewalk neutrals, MTA signage black, "NYC-MON is square" | Replace with ATELIER tokens (W1/W3). 23 files reference `hlynk`, `signage` or `concrete-` tokens. |
| `packages/theme/contrast.ts:2`, `packages/theme/build-css.mjs:182`, `packages/theme/theme.css:447` | "NYC-MON palette", "Square like the rest of NYC-MON" | Same rewrite. |
| `packages/ui/district/*` and 173 files using `district` | NYC district names as tone presets (`docs/SOURCE_PROVENANCE.md:46`) | Remove (item 9). |
| `apps/mobile/modules/reserved-regions/**` | Kotlin package `com.nycmon.reservedregions` (5 `.kt` files, `build.gradle:6`, `:25`), Swift flag `NYCMON_HAS_UIKIT_RESERVED_REGIONS`, podspec author `NYC-MON` and homepage `github.com/mikevocalz/nyc-mon` (`ReservedRegions.podspec:16-17`, `:26`) | Rename package and flag; keep the module (item 1 keeps its logic). Native rename, so it needs a native build check. |
| `apps/web/.env.example:1` | "apps/web: the NYC-MON product and promo site. Payload, its admin and Better…" | Rewrite when W4 adds the real env block. |
| `README.md:80`, `:113`, `CONTRIBUTING.md:3`, `:53`, `docs/ARCHITECTURE.md:41`, `docs/PLATFORMS.md:51`, `docs/RIVE.md:3`, `docs/TESTING.md:20`, `docs/COMPONENTS.md:69` | Provenance and process statements naming NYC-Mon as the source | Keep as attribution where it states provenance (licence notices must stay, `CONTRIBUTING.md:53`); reword product-facing sentences. |
| `docs/SOURCE_PROVENANCE.md` | Source repo, commit, list of what was removed and what still carries NYC-MON material (`:44-48`) | Keep and update; W1 adds the asset-pack provenance rows (law 10). |
| `docs/spec/archive/*`, `docs/spec/engineering/*`, `docs/spec/prompts/{MASTER_PROMPT_V5,SKILLS}.md`, `docs/spec/BUNDLE_README.md` | Earlier spec packs; hits are rules forbidding NYC-Mon IP ("Do not copy: NYC-Mon characters…") | Keep; they are the rules, not product text. |
| Binary `canvaskit.wasm` (3 copies) | Byte match only | No action. |

No hit for Mons, canon content, age gates, guardian consent or Alexa linking outside the spec rules above. The fork keeps NYC-MON's git history (581 commits; `docs/SOURCE_PROVENANCE.md:13` says audit it before publishing as a template); that is out of scope for W0 and noted for the release checklist.

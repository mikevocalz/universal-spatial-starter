# 3. Right-side navigation rail on each platform

Date: 2026-11-28

## Status

Accepted. Owner decisions 11 and "Navigation: keep PR #19" in `docs/evidence/PR0/DECISIONS.md`, checked against the Phase 0 audit (`docs/evidence/PR0/AUDIT.md`, items 1 to 3).

## Context

The ATELIER navigation spec puts the rail on the right edge everywhere it appears, with the drawer opening from the left and never moving the rail (master prompt v2 §1, "Navigation spec"). Law 7 asks for the platform's real control wherever one exists.

What the installed packages offer:

- `expo-router/native-tabs` has `preferredPlacement?: 'automatic' | 'sidebar' | 'tabBar'` (iOS 27+). It picks sidebar or tab bar, not an edge. react-native-screens maps it to `UITabBarController.sidebar.preferredPlacement` and pins each `UITab` to `UITabPlacementFixed`. The UIKit sidebar is a leading-edge control, and nothing installed moves it to the trailing edge (AUDIT.md:95, :101; `expo-router/build/native-tabs/types.d.ts:351-358`; `react-native-screens/ios/tabs/host/RNSTabsHostComponentView.mm:316-327`; `RNSTabBarController.mm:722-727`).
- `sidebarAdaptable` exists (iOS 18+) and also shows the leading sidebar only (AUDIT.md:96).
- No installed API renders an Android navigation rail. Native tabs on Android are a Material `BottomNavigationView`, capped at five items, and a search of every installed `.kt`, `.java`, `.swift` and `.d.ts` file for `NavigationRail` returned nothing (AUDIT.md:97, :100, finding 8 at :35).
- `@expo/ui` 58.0.30 has `NavigationBar` in Compose and `NavigationSplitView` in SwiftUI, but no `NavigationRail`, `NavigationSuiteScaffold` or `ModalNavigationDrawer`. The `NavigationSplitView` sidebar is the leading column (AUDIT.md:115).
- Compose can be extended through a local Expo module that registers an `ExpoUIView` (AUDIT.md:117, https://docs.expo.dev/versions/latest/sdk/ui/jetpack-compose/extending/). The page covers Compose only.

The shipped placement policy is PR #19 (`87a8853`): `packages/ui/adaptive-navigation.ts:64-88` treats any fold, reserved hinge or hardware column as foldable (`:71`), gives every foldable, tablet and headset the rail on the physical right (`:75-82`), and sets `menuInRail: rail && foldable` (`:86`). The rail has `pt-5`, 20 px of top padding (`packages/app/screens/AppShell.tsx:119`). Tests `packages/ui/adaptive-navigation.test.ts:58-62` cover the menu placement (AUDIT.md:52-58, :71).

The master prompt's spec puts folded foldables on bottom tabs. Mike decided on 2026-11-28 to keep PR #19 instead: "leave what we just did with the rail etc! we can revisit if needed." (DECISIONS.md:23-27).

## Decision

1. **Placement policy: PR #19, unchanged.** Every native foldable, folded or open, shows the right rail with the menu button at the bottom of the rail and 20 px of top padding. Tablets and headsets keep the right rail with the menu in the header. Identified phones keep bottom tabs in every orientation. `resolveAdaptiveNavigationPlacement` stays the one policy, and the W2 hosts consume its output instead of re-deriving posture. W2 does not change folded-foldable behaviour unless Mike reopens it. This overrides the master prompt's "folded foldables get bottom tabs" row.
2. **Android rail:** a Compose `NavigationRail` we own, hosted as an `@expo/ui` extension in a local Expo module, per the documented extension path (AUDIT.md:117). It sits on the physical right edge in LTR and RTL, as today (`adaptive-navigation.ts:30`, `AppShell.tsx:163-164`).
3. **Apple rail:** a SwiftUI rail we own, built from SwiftUI system materials, SF Symbols and standard hit targets, in a local Expo module view (decision 11). It counts as native under law 7, because no system control places a sidebar or rail on the trailing edge.
4. **Compact phones:** `NativeTabs` from `expo-router/native-tabs` with exactly five triggers: Shop, Spaces, Showroom, Inbox, Account. Labs stays out of the tab bar, since changing the visible tabs remounts the navigator (`NativeBottomTabsNavigator.js:108-122`, AUDIT.md:99, :103).
5. **Web and desktop:** the right rail as a web `<nav>`, which is the one place the JS rail survives. This changes only the web branch of the policy (`adaptive-navigation.ts:67-70` gives web no rail today; AUDIT.md:85).
6. Tab bar and rail never show together, and expanded layouts never get a second menu button in the header.

## Alternatives considered

- **`preferredPlacement: 'sidebar'` or `sidebarAdaptable` on iPad.** Native, but the sidebar is on the leading edge, which breaks the spec and collides with the left drawer. Rejected.
- **Keep the JS rail on native.** It works today, but law 7 bans styled views standing in for a native control. Rejected for native; kept for web, where there is no native rail.
- **Bottom tabs on folded foldables (the master prompt's spec).** Rejected by Mike's PR #19 decision.
- **Material `NavigationSuiteScaffold`.** It switches between bar and rail by window size, which is the decision `adaptive-navigation.ts` already makes from posture and device family. Two policies would disagree on foldables. Rejected; the Compose rail renders what the shared policy chooses.

## Consequences

- The rail is native code in two languages that ATELIER maintains. [ADR 0004](0004-expo-module-or-nitro-per-seam.md) records why each host is an Expo Module.
- Both hosts take their destinations from the W0 navigation registry, so retitling or reordering a destination stays a one-file change.
- Folded foldables keep a rail on a narrow screen. That trade-off is Mike's call and is reopened only by him.
- The rail position, menu placement and padding stay covered by `packages/ui/adaptive-navigation.test.ts`. W2 adds native-host tests for the same cases. Device evidence for either host is NOT VERIFIED until W2 records it.

## Apple host (W2b)

The Apple rail and drawer live in `apps/mobile/modules/native-navigation`, a local Expo module with two SwiftUI views, `RailView` and `DrawerView`. `packages/app/navigation/NativeNavigation.ios.tsx` exports them as the `NativeNavigationHost` from `native-nav.types.ts`.

- **Why not `preferredPlacement`.** It chooses between sidebar and tab bar on iOS 27+ and does not choose an edge; the UIKit sidebar is leading. A leading sidebar would also sit where the drawer opens. The rail is a SwiftUI view we own (decision 11).
- **Materials.** `glassEffect(_:in:)` (Liquid Glass, iOS 26+, `SwiftUICore.swiftinterface` in the iOS 27.1 SDK) behind the rail and the drawer panel, with `Material.regularMaterial` before iOS 26. The pods target iOS 16.4, the `ExpoModulesCore` floor.
- **Spacing.** The rail takes `RAIL_SPACING` as props, so the numbers live only in `native-nav.types.ts`. `RailLayout.swift` puts the menu's bottom edge `menuBottom` (20 pt) above the bottom inset and ends the bottom-aligned group `primaryGroupGap` (40 pt) above the menu. Without a menu in the rail (tablets), the group ends 20 pt above the inset. The first item is never higher than `top` (20 pt) below the top inset; when the group does not fit, it scrolls.
- **Hinge and camera.** `GeometryProxy.reservedRegions(kind:)` (iOS 27.1) supplies active division and occlusion regions. Any region that crosses the rail as a horizontal strip becomes a band, and items and the menu move above it. A region that runs down the rail's length is left to the shell. The hardware column is consumed once: when `hardwareWidth` is set, the rail is the column and gets no extra trailing padding (`RailColumn.swift`).
- **Drawer.** It slides in from the physical left in every locale, inside the frame left of the rail column, so it never moves or covers the rail. It is dismissed by a leftward swipe past a third of the panel width or a flick, by a scrim tap, by Escape (`keyboardShortcut(.cancelAction)` on Close) and by the VoiceOver escape gesture.
- **visionOS.** Not applicable to this module. `packages/spatial` only re-exports Viro's `isVisionOS` flag. The app has no visionOS target, `app.config.ts` and both podspecs declare iOS only, and nothing in the repo builds for `xros`. The contextual secondary panel waits for a visionOS host.
- **Tests.** `swift test` in the module runs the XCTest target in `Package.swift` against `ios/Layout`, which is pure Swift, on macOS or Linux with no simulator. `packages/app/navigation/native-nav-records.test.ts` covers what the wrappers send and how native events map back to registry ids.

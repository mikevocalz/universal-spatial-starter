// Props of the native rail, set by packages/app/navigation/NativeRail.ios.tsx.
// SOT: packages/app/navigation/native-nav.types.ts
// SOT-KEYWORDS: rail props expo swiftui field event dispatcher
import ExpoModulesCore
import SwiftUI

final class RailProps: ExpoSwiftUI.ViewProps {
  @Field var items: [NavItemRecord] = []
  @Field var selectedId: String?
  @Field var badges: [String: Int] = [:]
  /// Spoken after a badge count, e.g. "3 new".
  @Field var badgeNoun: String = ""
  /// The PR #19 `menuInRail` flag: the menu button lives at the bottom of the rail.
  @Field var showsMenu: Bool = false
  @Field var menuOpen: Bool = false
  @Field var menuLabel: String = ""
  @Field var navigationLabel: String = ""
  /// Labels beside icons on extra-large windows.
  @Field var expanded: Bool = false
  /// Width of an Apple hardware column the rail occupies (iPhone Duo), or 0.
  @Field var hardwareWidth: Double = 0
  /// `RAIL_SPACING` from packages/app/navigation/native-nav.types.ts.
  @Field var spacingTop: Double = RailSpacing.spec.top
  @Field var spacingMenuBottom: Double = RailSpacing.spec.menuBottom
  @Field var spacingPrimaryGroupGap: Double = RailSpacing.spec.primaryGroupGap
  /// `nativeNavTint(scheme)` from packages/app/navigation/native-nav.ts: the
  /// selected item's label and well. Nil leaves the system accent.
  @Field var tint: Color?

  var spacing: RailSpacing {
    RailSpacing(top: spacingTop, menuBottom: spacingMenuBottom, primaryGroupGap: spacingPrimaryGroupGap)
  }
  var onItemSelect = EventDispatcher()
  var onMenuPress = EventDispatcher()
}

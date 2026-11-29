// The navigation spec's rail spacing, in points inside the safe area. The JS
// wrapper passes `RAIL_SPACING` from packages/app/navigation/native-nav.types.ts,
// the one place the numbers live; `spec` mirrors it for the Swift tests and as
// the props' initial value before the first update arrives.
// SOT: packages/app/navigation/native-nav.types.ts (RAIL_SPACING)
// SOT-KEYWORDS: rail spacing top padding menu bottom primary group gap
struct RailSpacing: Equatable, Sendable {
  /// Space above the first destination, below the top inset.
  let top: Double
  /// Bottom inset to the bottom edge of the menu button. Without a menu in
  /// the rail (tablets, PR #19) the group takes the menu's slot at this gap.
  let menuBottom: Double
  /// The primary group ends this far above the menu button.
  let primaryGroupGap: Double

  static let spec = RailSpacing(top: 20, menuBottom: 20, primaryGroupGap: 40)
}

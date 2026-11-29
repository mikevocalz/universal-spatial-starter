// Horizontal space inside the rail. The shell sizes the rail as
// `hardwareWidth || railWidth + insets.right` (packages/app/screens/AppShell.tsx),
// so the trailing inset is consumed exactly once: on an iPhone Duo the system
// column IS the rail, and padding it again by its own width would leave no
// room for the destinations.
// SOT: packages/ui/adaptive-navigation.ts (hardwareWidth)
// SOT-KEYWORDS: rail hardware column trailing inset consumed once iphone duo
struct RailColumn: Equatable, Sendable {
  let trailingPadding: Double
  let contentWidth: Double

  static func resolve(width: Double, safeTrailing: Double, hardwareWidth: Double) -> RailColumn {
    let trailing = hardwareWidth > 0 ? 0 : max(safeTrailing, 0)
    return RailColumn(trailingPadding: trailing, contentWidth: max(width - trailing, 0))
  }
}

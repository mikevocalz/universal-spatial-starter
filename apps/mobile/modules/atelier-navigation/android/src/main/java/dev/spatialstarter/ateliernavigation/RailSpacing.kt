package dev.spatialstarter.ateliernavigation

/**
 * The rail's vertical spacing in dp, computed from the safe-area insets and
 * `RAIL_SPACING` (ADR 0003):
 *
 * - the first item starts `spec.top` below the top inset;
 * - the menu item ends `spec.menuBottom` above the bottom inset;
 * - the bottom-aligned primary group ends `spec.primaryGroupGap` above the menu item;
 * - with no menu in the rail, the primary group ends `spec.menuBottom` above the inset.
 *
 * Material 3's `NavigationRail` already pads its column by 4 dp top and bottom
 * and spaces every child by 4 dp (`NavigationRailVerticalPadding`,
 * material3 1.5.0-beta01 `NavigationRail.kt:126-136`, `:748-749`). Those 4 dp
 * are subtracted here so the measured distances match the tokens exactly.
 *
 * @property windowTop top window inset handed to `NavigationRail`.
 * @property windowBottom bottom window inset handed to `NavigationRail`.
 * @property windowRight right window inset: the rail's content clears a right-hand cutout or nav bar.
 * @property menuGapSpacer height of the spacer between the primary group and the menu item; 0 without a menu.
 */
data class RailSpacing(
  val windowTop: Float,
  val windowBottom: Float,
  val windowRight: Float,
  val menuGapSpacer: Float
) {
  companion object {
    /** `NavigationRailVerticalPadding` in material3 1.5.0-beta01; internal there, so mirrored. */
    const val RAIL_COLUMN_PADDING_DP = 4f

    fun compute(safeArea: SafeAreaRecord, spec: RailSpacingRecord, showMenu: Boolean): RailSpacing {
      require(safeArea.top >= 0f && safeArea.bottom >= 0f && safeArea.right >= 0f) { "Negative safe-area inset: $safeArea" }
      require(spec.top >= RAIL_COLUMN_PADDING_DP && spec.menuBottom >= RAIL_COLUMN_PADDING_DP) {
        "Rail padding below the rail's own $RAIL_COLUMN_PADDING_DP dp: $spec"
      }
      require(spec.primaryGroupGap >= 2 * RAIL_COLUMN_PADDING_DP) { "Primary-group gap below the rail's item spacing: $spec" }
      return RailSpacing(
        windowTop = safeArea.top + spec.top - RAIL_COLUMN_PADDING_DP,
        windowBottom = safeArea.bottom + spec.menuBottom - RAIL_COLUMN_PADDING_DP,
        windowRight = safeArea.right,
        menuGapSpacer = if (showMenu) spec.primaryGroupGap - 2 * RAIL_COLUMN_PADDING_DP else 0f
      )
    }
  }
}

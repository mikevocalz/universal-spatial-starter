package dev.spatialstarter.ateliernavigation

/** A destination ready to draw: resolved symbol, badge and selection. */
data class NavItemModel(
  val id: String,
  val label: String,
  val shortLabel: String,
  val symbol: MaterialSymbol,
  val badge: NavBadge?,
  val selected: Boolean
)

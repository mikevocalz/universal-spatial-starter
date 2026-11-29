package dev.spatialstarter.ateliernavigation

internal fun NavItemRecord.toNavItemModel(selectedId: String?): NavItemModel {
  require(id.isNotBlank()) { "Navigation item without an id" }
  require(label.isNotBlank()) { "Navigation item \"$id\" without a label" }
  return NavItemModel(
    id = id,
    label = label,
    shortLabel = shortLabel.ifBlank { label },
    symbol = MaterialSymbol.fromKey(this.symbol),
    badge = NavBadge.fromCount(badgeCount, badgeDescription),
    selected = id == selectedId
  )
}

// Rail sizes in points that the navigation spec leaves to the platform. The
// spec's own spacing (20 top, menu 20 above the inset, group 40 above the
// menu) arrives from JavaScript as RailSpacing.
// SOT: ./RailSpacing.swift
// SOT-KEYWORDS: rail item height hit target menu size
enum RailMetrics {
  /// HIG minimum hit target.
  static let hitTarget = 44.0
  /// Icon over label: 24 pt symbol, caption label, 8 pt of vertical padding.
  static let collapsedItemHeight = 56.0
  /// Icon beside label on extra-large windows.
  static let expandedItemHeight = hitTarget
  static let itemSpacing = 4.0
  static let menuSize = hitTarget
}

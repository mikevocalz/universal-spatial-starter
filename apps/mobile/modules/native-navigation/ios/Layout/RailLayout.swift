// Vertical placement of the rail: the menu button `spacing.menuBottom` above
// the bottom inset, the destinations bottom-aligned and ending
// `spacing.primaryGroupGap` above it, and every target moved clear of a fold
// or camera band. Pure, so the Swift package test target covers it without a
// simulator.
// SOT: ./RailSpacing.swift · ./RailMetrics.swift
// SOT-KEYWORDS: rail layout bottom aligned menu fold avoidance overflow
struct RailLayout: Equatable, Sendable {
  /// Top edge of each destination, in item order.
  let itemOffsets: [Double]
  /// Top edge of the menu button, or nil when the rail has no menu.
  let menuOffset: Double?
  /// Set when the group does not fit between the top padding and the menu:
  /// the view then scrolls the destinations inside this band-free span
  /// instead of positioning them at `itemOffsets`.
  let scrollSpan: RailSpan?

  var overflows: Bool { scrollSpan != nil }

  static func resolve(
    height: Double,
    safeTop: Double,
    safeBottom: Double,
    itemCount: Int,
    itemHeight: Double,
    hasMenu: Bool,
    spacing: RailSpacing = .spec,
    bands: [RailBand] = []
  ) -> RailLayout {
    let sorted = bands.sorted { $0.maxY > $1.maxY }
    let bottom = height - safeBottom
    let top = safeTop + spacing.top

    var menuOffset: Double?
    var cursor: Double
    if hasMenu {
      let menuTop = place(height: RailMetrics.menuSize, endingAt: bottom - spacing.menuBottom, avoiding: sorted)
      menuOffset = menuTop
      cursor = menuTop - spacing.primaryGroupGap
    } else {
      cursor = bottom - spacing.menuBottom
    }
    let groupBottom = cursor

    var offsets = [Double](repeating: 0, count: max(itemCount, 0))
    for index in offsets.indices.reversed() {
      let itemTop = place(height: itemHeight, endingAt: cursor, avoiding: sorted)
      offsets[index] = itemTop
      cursor = itemTop - RailMetrics.itemSpacing
    }

    let highest = offsets.first ?? menuOffset ?? top
    let scrollSpan = highest < top
      ? RailSpan.tallestFree(minY: top, maxY: max(groupBottom, top), avoiding: sorted)
      : nil
    return RailLayout(itemOffsets: offsets, menuOffset: menuOffset, scrollSpan: scrollSpan)
  }

  /// Top edge for a target of `height` whose bottom edge is at most `maxY`,
  /// moved above any band it would overlap. `bands` is sorted bottom first,
  /// so one pass settles the target above every band it meets.
  private static func place(height: Double, endingAt maxY: Double, avoiding bands: [RailBand]) -> Double {
    var top = maxY - height
    for band in bands where band.overlaps(minY: top, maxY: top + height) {
      top = band.minY - height
    }
    return top
  }
}

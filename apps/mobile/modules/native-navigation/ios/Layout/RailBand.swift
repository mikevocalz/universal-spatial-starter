// A horizontal strip of the rail that no destination may overlap: an active
// fold (division region) or a front camera (occlusion region) crossing the
// rail column. Rail coordinates: y grows downward from the rail's top edge.
// SOT: https://github.com/FloWritesCode/fwc-swiftui-skills/blob/3a6c74b/skills/swiftui-iphone-duo/reference.md (Reserved regions)
// SOT-KEYWORDS: rail hinge fold camera occlusion band
struct RailBand: Equatable, Sendable {
  let minY: Double
  let maxY: Double

  /// A region's frame in rail coordinates becomes a band only if it crosses
  /// the rail column and is a strip, not a column. A vertical fold that runs
  /// the length of the rail cannot be stepped around by moving items up or
  /// down; the shell has to place the rail beside it instead.
  init?(x: Double, y: Double, width: Double, height: Double, railWidth: Double, railHeight: Double) {
    guard width > 0 || height > 0 else { return nil }
    let crossesColumn = x < railWidth && x + width > 0
    let crossesHeight = y < railHeight && y + height > 0
    guard crossesColumn, crossesHeight, height < railHeight / 2 else { return nil }
    minY = max(0, y)
    maxY = min(railHeight, y + height)
  }

  init(minY: Double, maxY: Double) {
    self.minY = minY
    self.maxY = maxY
  }

  func overlaps(minY top: Double, maxY bottom: Double) -> Bool {
    top < maxY && bottom > minY
  }
}

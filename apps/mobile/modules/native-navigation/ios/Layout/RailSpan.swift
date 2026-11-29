// A vertical stretch of the rail, in rail coordinates (y grows downward). When
// the destinations overflow, they scroll inside the tallest span that no fold
// or camera band crosses, so a band never covers a scrolled destination.
// SOT: ./RailLayout.swift
// SOT-KEYWORDS: rail span scroll viewport band free overflow
struct RailSpan: Equatable, Sendable {
  let minY: Double
  let maxY: Double

  var height: Double { maxY - minY }

  /// The tallest part of `minY...maxY` that no band crosses. Ties go to the
  /// lower span, which keeps the group next to the menu. When bands cover the
  /// whole range, the range itself is returned: there is nowhere better.
  static func tallestFree(minY: Double, maxY: Double, avoiding bands: [RailBand]) -> RailSpan {
    var free = [RailSpan(minY: minY, maxY: maxY)]
    for band in bands {
      free = free.flatMap { span -> [RailSpan] in
        guard band.overlaps(minY: span.minY, maxY: span.maxY) else { return [span] }
        return [
          RailSpan(minY: span.minY, maxY: band.minY),
          RailSpan(minY: band.maxY, maxY: span.maxY),
        ].filter { $0.height > 0 }
      }
    }
    return free.max { $0.height < $1.height || ($0.height == $1.height && $0.minY < $1.minY) }
      ?? RailSpan(minY: minY, maxY: maxY)
  }
}

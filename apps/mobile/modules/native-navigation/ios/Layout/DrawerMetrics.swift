// Width of the leading drawer panel and the swipe that dismisses it.
// The panel is laid out inside the content column, so the rail is never in
// the container this measures and never covered.
// SOT-KEYWORDS: drawer panel width swipe dismiss threshold
enum DrawerMetrics {
  static let maxPanelWidth = 360.0
  static let minPanelWidth = 280.0
  static let panelFraction = 0.85
  /// A drag past this share of the panel width dismisses on release.
  static let dismissFraction = 1.0 / 3.0
  /// A flick whose predicted end passes this share dismisses too.
  static let flickFraction = 0.5

  static func panelWidth(containerWidth: Double) -> Double {
    let preferred = min(maxPanelWidth, max(minPanelWidth, containerWidth * panelFraction))
    return min(preferred, max(containerWidth, 0))
  }

  /// The panel follows a leftward drag and never moves right of its open edge.
  static func offset(translation: Double) -> Double {
    min(translation, 0)
  }

  static func shouldDismiss(translation: Double, predictedEnd: Double, panelWidth: Double) -> Bool {
    translation < -panelWidth * dismissFraction || predictedEnd < -panelWidth * flickFraction
  }
}

// The system material behind the rail and the drawer panel: Liquid Glass on
// iOS 26 and later, the regular material before it.
// SOT-KEYWORDS: liquid glass regular material navigation surface
import SwiftUI

struct NavigationSurface: View {
  var body: some View {
    if #available(iOS 26.0, *) {
      Rectangle().fill(.clear).glassEffect(.regular, in: Rectangle())
    } else {
      Rectangle().fill(.regularMaterial)
    }
  }
}

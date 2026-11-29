// The menu button at the bottom of the rail (PR #19 `menuInRail`). It opens
// the leading drawer; the drawer never moves or covers the rail.
// SOT-KEYWORDS: rail menu button drawer open
import SwiftUI

struct RailMenuButton: View {
  let label: String
  let action: () -> Void

  var body: some View {
    Button(action: action) {
      Image(systemName: "line.3.horizontal")
        .imageScale(.large)
        .frame(width: RailMetrics.menuSize, height: RailMetrics.menuSize)
        .contentShape(Circle())
    }
    .buttonStyle(.bordered)
    .buttonBorderShape(.roundedRectangle)
    .hoverEffect(.highlight)
    .accessibilityLabel(label)
  }
}

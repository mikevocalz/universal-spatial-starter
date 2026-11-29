// The dimmed area beside the open drawer panel. Tapping it closes the drawer;
// VoiceOver reads it as a Close button.
// SOT-KEYWORDS: drawer scrim tap dismiss
import SwiftUI

struct DrawerScrim: View {
  let label: String
  let action: () -> Void

  var body: some View {
    // `Color(white:opacity:)` is a View. `Color.black.opacity(_:)` resolves to
    // `ShapeStyle.opacity` in the iOS 27.1 SDK and has no `ignoresSafeArea`.
    Color(white: 0, opacity: 0.25)
      .ignoresSafeArea()
      .contentShape(Rectangle())
      .onTapGesture(perform: action)
      .accessibilityElement()
      .accessibilityLabel(label)
      .accessibilityAddTraits(.isButton)
      .accessibilityAction(.default, action)
  }
}

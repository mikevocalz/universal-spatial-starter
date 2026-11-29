// The dimmed area beside the open drawer panel. Tapping it closes the drawer;
// VoiceOver reads it as a Close button.
// SOT-KEYWORDS: drawer scrim tap dismiss
import SwiftUI

struct DrawerScrim: View {
  let label: String
  let action: () -> Void

  var body: some View {
    Color.black.opacity(0.25)
      .ignoresSafeArea()
      .contentShape(Rectangle())
      .onTapGesture(perform: action)
      .accessibilityElement()
      .accessibilityLabel(label)
      .accessibilityAddTraits(.isButton)
      .accessibilityAction(perform: action)
  }
}

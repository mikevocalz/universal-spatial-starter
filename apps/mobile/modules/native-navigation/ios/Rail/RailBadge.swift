// The count badge on a rail destination or drawer row. Hidden from VoiceOver:
// the row's accessibility value already speaks the count.
// SOT-KEYWORDS: badge count capsule
import SwiftUI

struct RailBadge: View {
  let text: String

  var body: some View {
    Text(text)
      .font(.caption2.weight(.semibold).monospacedDigit())
      .foregroundStyle(.white)
      .padding(.horizontal, 5)
      .frame(minWidth: 18, minHeight: 18)
      .background(Capsule().fill(.red))
      .accessibilityHidden(true)
  }
}

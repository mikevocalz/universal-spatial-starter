// One drawer destination: SF Symbol and label, badge, selected highlight and
// the same VoiceOver label, value and selected trait as a rail item.
// SOT: ../Layout/NavItemModel.swift
// SOT-KEYWORDS: drawer row sidebar label badge selected voiceover
import SwiftUI

struct DrawerRow: View {
  let item: NavItemModel
  let action: () -> Void

  var body: some View {
    Button(action: action) {
      HStack {
        Label(item.label, systemImage: item.systemImage)
          .symbolVariant(item.isSelected ? .fill : .none)
          .fontWeight(item.isSelected ? .semibold : .regular)
        Spacer(minLength: 0)
        if let badge = item.badge { RailBadge(text: badge.text) }
      }
      .frame(minHeight: RailMetrics.hitTarget)
      .contentShape(Rectangle())
    }
    .foregroundStyle(item.isSelected ? AnyShapeStyle(.tint) : AnyShapeStyle(.primary))
    .listRowBackground(item.isSelected ? Color.accentColor.opacity(0.16) : Color.clear)
    .accessibilityLabel(item.label)
    .accessibilityValue(item.badge?.accessibilityValue ?? "")
    .accessibilityAddTraits(item.isSelected ? .isSelected : [])
  }
}

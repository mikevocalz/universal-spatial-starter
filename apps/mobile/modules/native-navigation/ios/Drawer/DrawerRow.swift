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
    .listRowBackground(Rectangle().fill(rowFill))
    .accessibilityLabel(item.label)
    .accessibilityValue(item.badge?.accessibilityValue ?? "")
    .accessibilityAddTraits(item.isSelected ? .isSelected : [])
  }

  /// The selected row's well reads `.tint`, the ATELIER tint DrawerView sets,
  /// so it matches the selected label; it used `Color.accentColor` before.
  private var rowFill: AnyShapeStyle {
    item.isSelected ? AnyShapeStyle(.tint.opacity(0.16)) : AnyShapeStyle(Color.clear)
  }
}

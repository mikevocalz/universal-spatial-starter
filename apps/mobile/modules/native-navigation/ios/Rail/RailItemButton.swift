// One rail destination: SF Symbol over (or beside) its label, a badge, the
// selected fill, and the VoiceOver label, value and selected trait.
// SOT: ../Layout/NavItemModel.swift
// SOT-KEYWORDS: rail item button sf symbol badge selected voiceover
import SwiftUI

struct RailItemButton: View {
  let item: NavItemModel
  let expanded: Bool
  let height: Double
  let action: () -> Void

  var body: some View {
    Button(action: action) {
      label
        .frame(maxWidth: .infinity, minHeight: height, maxHeight: height)
        .background {
          if item.isSelected {
            RoundedRectangle(cornerRadius: 12, style: .continuous).fill(.tint.opacity(0.16))
          }
        }
        .contentShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
    }
    .buttonStyle(.plain)
    .foregroundStyle(item.isSelected ? AnyShapeStyle(.tint) : AnyShapeStyle(.secondary))
    .padding(.horizontal, 6)
    .hoverEffect(.highlight)
    .accessibilityLabel(item.label)
    .accessibilityValue(item.badge?.accessibilityValue ?? "")
    .accessibilityAddTraits(item.isSelected ? .isSelected : [])
  }

  @ViewBuilder private var label: some View {
    let symbol = Image(systemName: item.systemImage)
      .symbolVariant(item.isSelected ? .fill : .none)
      .imageScale(.large)
    if expanded {
      HStack(spacing: 12) {
        symbol
        Text(item.label).font(.subheadline.weight(item.isSelected ? .semibold : .regular)).lineLimit(1)
        Spacer(minLength: 0)
        if let badge = item.badge { RailBadge(text: badge.text) }
      }
      .padding(.horizontal, 12)
    } else {
      VStack(spacing: 4) {
        symbol.overlay(alignment: .topTrailing) {
          if let badge = item.badge { RailBadge(text: badge.text).offset(x: 12, y: -8) }
        }
        Text(item.shortLabel)
          .font(.caption2.weight(item.isSelected ? .semibold : .regular))
          .lineLimit(1)
          .minimumScaleFactor(0.8)
      }
    }
  }
}

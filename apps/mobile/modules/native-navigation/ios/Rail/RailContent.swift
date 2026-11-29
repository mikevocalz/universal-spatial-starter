// Places the rail's destinations and menu button at the offsets RailLayout
// computed. When the group does not fit, the destinations scroll from the top
// padding instead and the menu stays pinned.
// SOT: ../Layout/RailLayout.swift
// SOT-KEYWORDS: rail content positioned scroll overflow menu
import SwiftUI

struct RailContent: View {
  let items: [NavItemModel]
  let itemHeight: Double
  let expanded: Bool
  let menuLabel: String
  let column: RailColumn
  let layout: RailLayout
  let spacing: RailSpacing
  let safeTop: Double
  let onSelect: (String) -> Void
  let onMenu: () -> Void

  var body: some View {
    ZStack(alignment: .topLeading) {
      if layout.overflows {
        ScrollView {
          VStack(spacing: RailMetrics.itemSpacing) {
            ForEach(items) { item in button(for: item) }
          }
          .padding(.top, safeTop + spacing.top)
          .padding(.bottom, spacing.primaryGroupGap)
        }
        .scrollIndicators(.hidden)
        .frame(height: layout.menuOffset.map { CGFloat($0) })
      } else {
        ForEach(Array(items.enumerated()), id: \.element.id) { index, item in
          button(for: item).offset(y: layout.itemOffsets[index])
        }
      }
      if let menuOffset = layout.menuOffset {
        RailMenuButton(label: menuLabel, action: onMenu)
          .frame(width: column.contentWidth)
          .offset(y: menuOffset)
      }
    }
    .frame(width: column.contentWidth, alignment: .topLeading)
    .padding(.trailing, column.trailingPadding)
  }

  private func button(for item: NavItemModel) -> some View {
    RailItemButton(item: item, expanded: expanded, height: itemHeight) { onSelect(item.id) }
      .frame(width: column.contentWidth)
  }
}

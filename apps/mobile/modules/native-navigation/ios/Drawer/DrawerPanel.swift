// The drawer's panel: a header with the Close button, then a sidebar-style
// List with one Section per registry drawer group.
// SOT: packages/app/navigation/registry.ts (DRAWER_GROUPS, drawerSections)
// SOT-KEYWORDS: drawer panel sidebar list sections close button escape
import SwiftUI

struct DrawerPanel: View {
  let title: String
  let closeLabel: String
  let sections: [DrawerSectionModel]
  let onSelect: (String) -> Void
  let onClose: () -> Void

  var body: some View {
    VStack(spacing: 0) {
      HStack {
        Text(title)
          .font(.headline)
          .accessibilityAddTraits(.isHeader)
        Spacer(minLength: 0)
        Button(action: onClose) {
          Label(closeLabel, systemImage: "xmark")
            .labelStyle(.iconOnly)
            .frame(width: RailMetrics.hitTarget, height: RailMetrics.hitTarget)
            .contentShape(Rectangle())
        }
        .keyboardShortcut(.cancelAction)
        .hoverEffect(.highlight)
      }
      .padding(.leading, 20)
      .padding(.trailing, 8)
      .padding(.vertical, 4)

      List {
        ForEach(sections) { section in
          Section(section.label) {
            ForEach(section.items) { item in
              DrawerRow(item: item) { onSelect(item.id) }
            }
          }
        }
      }
      .listStyle(.sidebar)
      .scrollContentBackground(.hidden)
    }
  }
}

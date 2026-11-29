// A drawer section as rendered: registry group id and label, with its rows.
// Empty sections are dropped, as `drawerSections` drops them in
// packages/app/navigation/registry.ts.
// SOT: packages/app/navigation/registry.ts (drawerSections)
// SOT-KEYWORDS: drawer section model registry group
struct DrawerSectionModel: Equatable, Identifiable, Sendable {
  let id: String
  let label: String
  let items: [NavItemModel]

  static func models(
    sections: [DrawerSectionInput],
    selectedId: String?,
    badges: [String: Int],
    badgeNoun: String
  ) -> [DrawerSectionModel] {
    sections.compactMap { section in
      let items = NavItemModel.models(inputs: section.items, selectedId: selectedId, badges: badges, badgeNoun: badgeNoun)
      return items.isEmpty ? nil : DrawerSectionModel(id: section.id, label: section.label, items: items)
    }
  }
}

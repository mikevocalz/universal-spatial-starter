// One destination as JavaScript describes it: registry id, full label, the
// shorter label a collapsed rail shows, and the SF Symbol from
// packages/app/navigation/nav-symbols.ts.
// SOT: packages/app/navigation/native-nav.types.ts (NativeNavItem)
// SOT-KEYWORDS: native nav item input id label short label symbol
struct NavItemInput: Equatable, Sendable {
  let id: String
  let label: String
  let shortLabel: String
  let systemImage: String

  init(id: String, label: String, shortLabel: String? = nil, systemImage: String) {
    self.id = id
    self.label = label
    self.shortLabel = shortLabel.flatMap { $0.isEmpty ? nil : $0 } ?? label
    self.systemImage = systemImage
  }
}

// One drawer group as JavaScript sends it (registry `DRAWER_GROUPS` order).
// SOT-KEYWORDS: drawer section input registry group
struct DrawerSectionInput: Equatable, Sendable {
  let id: String
  let label: String
  let items: [NavItemInput]
}

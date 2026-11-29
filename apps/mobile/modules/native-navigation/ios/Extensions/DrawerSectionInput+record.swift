// SOT-KEYWORDS: drawer section record to input conversion
extension DrawerSectionInput {
  init(record: DrawerSectionRecord) {
    self.init(id: record.id, label: record.label, items: record.items.map(NavItemInput.init(record:)))
  }
}

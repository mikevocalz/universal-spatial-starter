// SOT-KEYWORDS: nav item record to input conversion
extension NavItemInput {
  init(record: NavItemRecord) {
    self.init(id: record.id, label: record.label, shortLabel: record.shortLabel, systemImage: record.systemImage)
  }
}

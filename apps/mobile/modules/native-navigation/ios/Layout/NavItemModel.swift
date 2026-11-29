// What a rail or drawer row renders: selection, the badge text and the
// VoiceOver value derived from the badge count.
// SOT: ./NavItemInput.swift
// SOT-KEYWORDS: native nav item model selected badge accessibility value
struct NavItemModel: Equatable, Identifiable, Sendable {
  /// Counts above this read as "99+", the way system badges cap them.
  static let badgeCap = 99

  let id: String
  /// Full label: expanded rail, drawer row and the VoiceOver name.
  let label: String
  /// Collapsed rail label; the full label when the registry sets none.
  let shortLabel: String
  let systemImage: String
  let isSelected: Bool
  let badgeText: String?
  let accessibilityValue: String?

  init(input: NavItemInput, selectedId: String?, badgeCount: Int?, badgeNoun: String) {
    id = input.id
    label = input.label
    shortLabel = input.shortLabel
    systemImage = input.systemImage
    isSelected = input.id == selectedId
    guard let badgeCount, badgeCount > 0 else {
      badgeText = nil
      accessibilityValue = nil
      return
    }
    badgeText = badgeCount > Self.badgeCap ? "\(Self.badgeCap)+" : String(badgeCount)
    accessibilityValue = badgeNoun.isEmpty ? String(badgeCount) : "\(badgeCount) \(badgeNoun)"
  }

  /// Duplicate ids keep their first occurrence so SwiftUI identity stays stable.
  static func models(
    inputs: [NavItemInput],
    selectedId: String?,
    badges: [String: Int],
    badgeNoun: String
  ) -> [NavItemModel] {
    var seen = Set<String>()
    return inputs.compactMap { input in
      guard seen.insert(input.id).inserted else { return nil }
      return NavItemModel(input: input, selectedId: selectedId, badgeCount: badges[input.id], badgeNoun: badgeNoun)
    }
  }
}

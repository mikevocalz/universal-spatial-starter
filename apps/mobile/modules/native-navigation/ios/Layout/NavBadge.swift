// A destination's count badge: the text the capsule shows and the value
// VoiceOver reads. The two exist together or not at all, so a row without a
// badge has `badge == nil` rather than two nil fields.
// SOT: ./NavItemModel.swift
// SOT-KEYWORDS: nav badge count text voiceover value cap
struct NavBadge: Equatable, Sendable {
  /// Counts above this read as "99+", the way system badges cap them.
  static let cap = 99

  /// Capsule text, capped at "99+".
  let text: String
  /// The full count with the badge noun, e.g. "140 new".
  let accessibilityValue: String

  /// nil for a missing, zero or negative count.
  init?(count: Int?, noun: String) {
    guard let count, count > 0 else { return nil }
    text = count > Self.cap ? "\(Self.cap)+" : String(count)
    accessibilityValue = noun.isEmpty ? String(count) : "\(count) \(noun)"
  }
}

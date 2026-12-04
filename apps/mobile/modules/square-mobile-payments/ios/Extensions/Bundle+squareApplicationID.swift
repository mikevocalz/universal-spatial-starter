import Foundation

extension Bundle {
  /// The Square application id the config plugin wrote to Info.plist, or nil when it is unset or empty.
  var squareApplicationID: String? {
    guard let value = object(forInfoDictionaryKey: "SquareApplicationID") as? String else { return nil }
    let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
    return trimmed.isEmpty ? nil : trimmed
  }

  /// True when the config plugin added the Tap to Pay on iPhone entitlement to this build.
  var hasTapToPayEntitlement: Bool {
    object(forInfoDictionaryKey: "SquareTapToPayEntitlement") as? Bool ?? false
  }
}

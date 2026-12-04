import SquareMobilePaymentsSDK

extension Currency {
  /// The SDK currency for an ISO 4217 code, or nil when the SDK has none for it.
  static func from(isoCode: String) -> Currency? {
    switch isoCode.uppercased() {
    case "USD": return .USD
    case "CAD": return .CAD
    case "GBP": return .GBP
    case "AUD": return .AUD
    case "EUR": return .EUR
    case "JPY": return .JPY
    default: return nil
    }
  }
}

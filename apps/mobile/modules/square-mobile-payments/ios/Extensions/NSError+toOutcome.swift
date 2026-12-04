import Foundation

extension NSError {
  /// A failed payment as the JS facade expects it. The SDK's message is kept; it holds no card data.
  func toOutcome() -> PaymentOutcomeRecord {
    let outcome = PaymentOutcomeRecord()
    outcome.kind = "failed"
    outcome.code = "\(domain)#\(code)"
    outcome.message = localizedDescription
    return outcome
  }
}

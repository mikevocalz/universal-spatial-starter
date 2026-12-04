import SquareMobilePaymentsSDK

extension Payment {
  /// An online payment carries Square's payment id for the server to verify; an offline one only has a local id until it uploads.
  func toOutcome() -> PaymentOutcomeRecord {
    let outcome = PaymentOutcomeRecord()
    if let offline = self as? OfflinePayment {
      outcome.kind = "offline"
      outcome.localId = offline.localID
      return outcome
    }
    guard let paymentID = id else {
      outcome.kind = "failed"
      outcome.code = "missing_payment_id"
      return outcome
    }
    outcome.kind = "completed"
    outcome.paymentId = paymentID
    return outcome
  }
}

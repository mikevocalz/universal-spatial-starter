// Owns the one payment the SDK can run at a time and turns the delegate's
// callbacks into a single promise result. Used only on the main queue: the
// module's functions run there (runOnQueue(.main)) and the SDK presents its
// payment UI and calls its delegate there.
import ExpoModulesCore
import SquareMobilePaymentsSDK
import UIKit

final class PaymentSession: NSObject, PaymentManagerDelegate {
  private var pending: Promise?
  private var handle: PaymentHandle?

  var isRunning: Bool { pending != nil }

  func start(_ request: PaymentRequestRecord, from viewController: UIViewController, promise: Promise) {
    guard pending == nil else {
      promise.reject("PAYMENT_IN_PROGRESS", "A payment is already in progress.")
      return
    }
    guard let currency = Currency.from(isoCode: request.currency), request.amount > 0 else {
      promise.reject("INVALID_AMOUNT", "The SDK cannot take this amount or currency.")
      return
    }
    let parameters = PaymentParameters(
      paymentAttemptID: request.paymentAttemptId,
      amountMoney: Money(amount: UInt(request.amount), currency: currency),
      // Online only: an offline payment cannot be verified by the server until it uploads.
      processingMode: .onlineOnly
    )
    parameters.referenceID = request.referenceId
    parameters.orderID = request.orderId
    parameters.note = request.note
    parameters.autocomplete = true
    let methods = request.method == "tap_to_pay" ? AdditionalPaymentMethods.tapToPay : AdditionalPaymentMethods([])
    let prompt = PromptParameters(mode: .default, additionalMethods: methods)
    pending = promise
    handle = MobilePaymentsSDK.shared.paymentManager.startPayment(parameters, promptParameters: prompt, from: viewController, delegate: self)
    if handle == nil {
      // The SDK refused to start; it reports why through didFail, which already settled the promise.
      if pending != nil {
        settle(failure: "START_REFUSED", message: "The Square SDK did not start the payment.")
      }
    }
  }

  func paymentManager(_ paymentManager: PaymentManager, didFinish payment: Payment) {
    settle(payment.toOutcome())
  }

  func paymentManager(_ paymentManager: PaymentManager, didFail payment: Payment, withError error: Error) {
    settle((error as NSError).toOutcome())
  }

  func paymentManager(_ paymentManager: PaymentManager, didCancel payment: Payment) {
    let outcome = PaymentOutcomeRecord()
    outcome.kind = "canceled"
    settle(outcome)
  }

  private func settle(failure code: String, message: String) {
    let outcome = PaymentOutcomeRecord()
    outcome.kind = "failed"
    outcome.code = code
    outcome.message = message
    settle(outcome)
  }

  private func settle(_ outcome: PaymentOutcomeRecord) {
    let promise = pending
    pending = nil
    handle = nil
    promise?.resolve(outcome)
  }
}

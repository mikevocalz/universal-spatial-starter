package dev.spatialstarter.squaremobilepayments

import com.squareup.sdk.mobilepayments.payment.Payment

/** An online payment carries Square's payment id for the server to verify; an offline one only has a local id until it uploads. */
internal fun Payment.toOutcome(): PaymentOutcomeRecord {
  val outcome = PaymentOutcomeRecord()
  when (this) {
    is Payment.OnlinePayment -> {
      outcome.kind = "completed"
      outcome.paymentId = id
    }
    is Payment.OfflinePayment -> {
      outcome.kind = "offline"
      outcome.localId = localId
    }
  }
  return outcome
}

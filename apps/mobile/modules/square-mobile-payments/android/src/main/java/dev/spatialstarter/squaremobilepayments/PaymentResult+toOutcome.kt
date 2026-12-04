package dev.spatialstarter.squaremobilepayments

import com.squareup.sdk.mobilepayments.core.Result
import com.squareup.sdk.mobilepayments.payment.Payment
import com.squareup.sdk.mobilepayments.payment.PaymentErrorCode

/** The SDK's payment result as the JS facade expects it. A buyer or staff cancel is `canceled`, not `failed`. */
internal fun Result<Payment, PaymentErrorCode>.toOutcome(): PaymentOutcomeRecord {
  when (this) {
    is Result.Success -> return value.toOutcome()
    is Result.Failure -> {
      val outcome = PaymentOutcomeRecord()
      outcome.kind = if (errorCode == PaymentErrorCode.CANCELED) "canceled" else "failed"
      outcome.code = errorCode.name
      outcome.message = errorMessage
      return outcome
    }
  }
}

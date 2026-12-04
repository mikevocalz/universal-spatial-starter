package dev.spatialstarter.squaremobilepayments

import com.squareup.sdk.mobilepayments.MobilePaymentsSdk
import com.squareup.sdk.mobilepayments.payment.Money
import com.squareup.sdk.mobilepayments.payment.PaymentHandle
import com.squareup.sdk.mobilepayments.payment.PaymentParameters
import com.squareup.sdk.mobilepayments.payment.ProcessingMode
import com.squareup.sdk.mobilepayments.payment.PromptMode
import com.squareup.sdk.mobilepayments.payment.PromptParameters
import expo.modules.kotlin.Promise

/**
 * Owns the one payment the SDK can run at a time. Used only on the main
 * thread: the module's functions run there and the SDK delivers its result
 * callback there.
 */
class PaymentSession {
  private var handle: PaymentHandle? = null

  fun start(request: PaymentRequestRecord, promise: Promise) {
    if (handle != null) {
      promise.reject("PAYMENT_IN_PROGRESS", "A payment is already in progress.", null)
      return
    }
    val currency = currencyCodeOf(request.currency)
    if (currency == null || request.amount <= 0) {
      promise.reject("INVALID_AMOUNT", "The SDK cannot take this amount or currency.", null)
      return
    }
    // Online only: an offline payment cannot be verified by the server until it uploads.
    val parameters = PaymentParameters.Builder(Money(request.amount, currency), ProcessingMode.ONLINE_ONLY, false, request.paymentAttemptId)
      .referenceId(request.referenceId)
      .orderId(request.orderId)
      .autocomplete(true)
      .apply { request.note?.let { note(it) } }
      .build()
    // Tap to Pay on Android is offered by the SDK's own prompt when the phone is capable; no extra method is added.
    val prompt = PromptParameters(PromptMode.DEFAULT, emptyList())
    handle = MobilePaymentsSdk.paymentManager().startPaymentActivity(parameters, prompt) { result ->
      handle = null
      promise.resolve(result.toOutcome())
    }
  }
}

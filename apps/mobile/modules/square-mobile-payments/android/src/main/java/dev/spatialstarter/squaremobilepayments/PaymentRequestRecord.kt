package dev.spatialstarter.squaremobilepayments

import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

/** One payment for the SDK to collect, against the Square order the server created (`orderId`). `referenceId` is the server's checkout id. */
class PaymentRequestRecord : Record {
  @Field val amount: Long = 0
  @Field val currency: String = ""
  @Field val paymentAttemptId: String = ""
  @Field val referenceId: String = ""
  @Field val orderId: String = ""
  @Field val note: String? = null
  @Field val method: String = "reader"
}

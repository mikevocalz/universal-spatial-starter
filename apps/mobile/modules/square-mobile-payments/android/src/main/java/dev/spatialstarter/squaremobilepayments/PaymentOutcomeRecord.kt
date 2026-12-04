package dev.spatialstarter.squaremobilepayments

import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

/** What the SDK reported. `completed` is not "paid": the server verifies `paymentId` with GetPayment first. */
class PaymentOutcomeRecord : Record {
  @Field var kind: String = "failed"
  @Field var paymentId: String? = null
  @Field var localId: String? = null
  @Field var code: String? = null
  @Field var message: String? = null
}

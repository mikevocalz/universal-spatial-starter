import ExpoModulesCore

/// One payment for the SDK to collect, against the Square order the server created (`orderId`). `referenceId` is the server's checkout id.
struct PaymentRequestRecord: Record {
  @Field var amount: Int = 0
  @Field var currency: String = ""
  @Field var paymentAttemptId: String = ""
  @Field var referenceId: String = ""
  @Field var orderId: String = ""
  @Field var note: String?
  @Field var method: String = "reader"
}

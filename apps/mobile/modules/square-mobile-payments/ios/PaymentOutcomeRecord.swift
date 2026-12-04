import ExpoModulesCore

/// What the SDK reported. `completed` is not "paid": the server verifies `paymentId` with GetPayment first.
struct PaymentOutcomeRecord: Record {
  @Field var kind: String = "failed"
  @Field var paymentId: String?
  @Field var localId: String?
  @Field var code: String?
  @Field var message: String?
}

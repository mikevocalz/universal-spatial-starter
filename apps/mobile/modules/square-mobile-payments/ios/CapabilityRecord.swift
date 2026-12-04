import ExpoModulesCore

/// What the device side can do right now. `reason` is a stable code; the JS facade turns it into copy.
struct CapabilityRecord: Record {
  @Field var sdkInitialized: Bool = false
  @Field var sdkVersion: String?
  @Field var environment: String?
  @Field var authorized: Bool = false
  @Field var readerStatus: String = "unsupported"
  @Field var readerReason: String?
  @Field var tapToPayStatus: String = "unsupported"
  @Field var tapToPayReason: String?
}

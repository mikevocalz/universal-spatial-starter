// Whether MobilePaymentsSDK.initialize ran. Reading MobilePaymentsSDK.shared
// before it does is a programmer error in the SDK, so every module call checks
// this first. Written once on the main thread at launch, read on the main queue.
enum SquareSDKState {
  private(set) static var isInitialized = false

  static func markInitialized() {
    isInitialized = true
  }
}

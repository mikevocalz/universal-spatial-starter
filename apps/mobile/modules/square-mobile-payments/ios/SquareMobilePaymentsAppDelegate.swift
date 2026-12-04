// Initializes Square's Mobile Payments SDK at launch, which the SDK requires
// (https://developer.squareup.com/docs/mobile-payments-sdk/ios). The Square
// application id is public (the browser and mobile SDKs are initialized with
// it); the config plugin writes it to Info.plist as SquareApplicationID. With
// no id the SDK stays uninitialized and every capability reports why.
import ExpoModulesCore
import SquareMobilePaymentsSDK
import UIKit

public final class SquareMobilePaymentsAppDelegate: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    guard let applicationID = Bundle.main.squareApplicationID else {
      return true
    }
    MobilePaymentsSDK.initialize(applicationLaunchOptions: launchOptions, squareApplicationID: applicationID)
    SquareSDKState.markInitialized()
    return true
  }
}

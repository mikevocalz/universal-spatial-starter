// Square Mobile Payments SDK for JS (packages/square-pos, src/native).
//
// The module collects a card payment on the device and reports what the SDK
// said. It never decides that a payment is paid: the JS facade sends the
// payment id to the server, which reads it back from Square (GetPayment) and
// settles the attempt only if it matches. Authorization takes the merchant's
// OAuth access token, as Square's SDK requires
// (https://developer.squareup.com/docs/mobile-payments-sdk/ios/configure-authorize);
// the token is passed straight to the SDK and never stored or echoed here.
import ExpoModulesCore
import SquareMobilePaymentsSDK
import UIKit

public final class SquareMobilePaymentsModule: Module {
  private let session = PaymentSession()

  public func definition() -> ModuleDefinition {
    Name("SquareMobilePayments")

    AsyncFunction("getCapabilities") { (promise: Promise) in
      CapabilityProbe.report { promise.resolve($0) }
    }.runOnQueue(.main)

    AsyncFunction("authorize") { (accessToken: String, locationID: String, promise: Promise) in
      guard SquareSDKState.isInitialized else {
        promise.reject("SDK_NOT_INITIALIZED", "The Square SDK is not initialized: SquareApplicationID is missing from Info.plist.")
        return
      }
      let manager = MobilePaymentsSDK.shared.authorizationManager
      if manager.state == .authorized {
        promise.resolve(nil)
        return
      }
      manager.authorize(withAccessToken: accessToken, locationID: locationID) { error in
        if let error = error as NSError? {
          promise.reject("AUTHORIZATION_FAILED", "\(error.domain)#\(error.code)")
        } else {
          promise.resolve(nil)
        }
      }
    }.runOnQueue(.main)

    AsyncFunction("deauthorize") { (promise: Promise) in
      guard SquareSDKState.isInitialized else {
        promise.resolve(nil)
        return
      }
      MobilePaymentsSDK.shared.authorizationManager.deauthorize { promise.resolve(nil) }
    }.runOnQueue(.main)

    AsyncFunction("startPayment") { [weak self] (request: PaymentRequestRecord, promise: Promise) in
      guard SquareSDKState.isInitialized else {
        promise.reject("SDK_NOT_INITIALIZED", "The Square SDK is not initialized.")
        return
      }
      guard let self, let viewController = self.appContext?.utilities?.currentViewController() else {
        promise.reject("NO_VIEW_CONTROLLER", "There is no screen to present the payment on.")
        return
      }
      self.session.start(request, from: viewController, promise: promise)
    }.runOnQueue(.main)

    AsyncFunction("presentReaderSettings") { [weak self] (promise: Promise) in
      guard SquareSDKState.isInitialized else {
        promise.reject("SDK_NOT_INITIALIZED", "The Square SDK is not initialized.")
        return
      }
      guard let viewController = self?.appContext?.utilities?.currentViewController() else {
        promise.reject("NO_VIEW_CONTROLLER", "There is no screen to present the settings on.")
        return
      }
      MobilePaymentsSDK.shared.settingsManager.presentSettings(with: viewController) { error in
        if let error = error as NSError? {
          promise.reject("SETTINGS_FAILED", "\(error.domain)#\(error.code)")
        } else {
          promise.resolve(nil)
        }
      }
    }.runOnQueue(.main)

    AsyncFunction("linkAppleAccount") { (promise: Promise) in
      guard SquareSDKState.isInitialized else {
        promise.reject("SDK_NOT_INITIALIZED", "The Square SDK is not initialized.")
        return
      }
      MobilePaymentsSDK.shared.readerManager.tapToPaySettings.linkAppleAccount { error in
        if let error = error as NSError? {
          promise.reject("LINK_FAILED", "\(error.domain)#\(error.code)")
        } else {
          promise.resolve(nil)
        }
      }
    }.runOnQueue(.main)
  }
}

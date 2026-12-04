package dev.spatialstarter.squaremobilepayments

import com.squareup.sdk.mobilepayments.MobilePaymentsSdk
import com.squareup.sdk.mobilepayments.core.Result
import expo.modules.kotlin.Promise
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Square Mobile Payments SDK for JS (packages/square-pos, src/native).
 *
 * The module collects a card payment on the device and reports what the SDK
 * said. It never decides that a payment is paid: the JS facade sends the
 * payment id to the server, which reads it back from Square (GetPayment) and
 * settles the attempt only if it matches. Authorization takes the merchant's
 * OAuth access token, as Square's SDK requires; the token goes straight to the
 * SDK and is never stored or echoed here.
 */
class SquareMobilePaymentsModule : Module() {
  private val session = PaymentSession()

  override fun definition() = ModuleDefinition {
    Name("SquareMobilePayments")

    AsyncFunction("getCapabilities") {
      val context = appContext.reactContext ?: throw IllegalStateException("No React context")
      CapabilityProbe.report(context)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("authorize") { accessToken: String, locationId: String, promise: Promise ->
      if (!SquareSdkInitializer.isInitialized) {
        promise.reject("SDK_NOT_INITIALIZED", "The Square SDK is not initialized: the application id is missing from the manifest.", null)
        return@AsyncFunction
      }
      val manager = MobilePaymentsSdk.authorizationManager()
      if (manager.authorizationState.isAuthorized) {
        promise.resolve(null)
        return@AsyncFunction
      }
      manager.authorize(accessToken, locationId) { result ->
        if (result is Result.Success) {
          promise.resolve(null)
        } else {
          promise.reject("AUTHORIZATION_FAILED", result.failureCode() ?: "UNKNOWN", null)
        }
      }
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("deauthorize") {
      if (SquareSdkInitializer.isInitialized) MobilePaymentsSdk.authorizationManager().deauthorize()
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("startPayment") { request: PaymentRequestRecord, promise: Promise ->
      if (!SquareSdkInitializer.isInitialized) {
        promise.reject("SDK_NOT_INITIALIZED", "The Square SDK is not initialized.", null)
        return@AsyncFunction
      }
      session.start(request, promise)
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("presentReaderSettings") { promise: Promise ->
      if (!SquareSdkInitializer.isInitialized) {
        promise.reject("SDK_NOT_INITIALIZED", "The Square SDK is not initialized.", null)
        return@AsyncFunction
      }
      MobilePaymentsSdk.settingsManager().showSettings { result ->
        if (result is Result.Success) promise.resolve(null) else promise.reject("SETTINGS_FAILED", result.failureCode() ?: "UNKNOWN", null)
      }
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("linkAppleAccount") { promise: Promise ->
      promise.reject("NOT_SUPPORTED", "Apple account linking exists only on iPhone.", null)
    }
  }
}

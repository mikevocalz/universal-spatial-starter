// Builds the device-side capability report. Each requirement that is missing
// gives a stable reason code instead of a guess; nothing here says a payment
// method works unless the SDK itself reports it can.
import SquareMobilePaymentsSDK
import UIKit

enum CapabilityProbe {
  static func report(completion: @escaping (CapabilityRecord) -> Void) {
    let record = CapabilityRecord()
    guard SquareSDKState.isInitialized else {
      record.readerReason = Bundle.main.squareApplicationID == nil ? "application_id_missing" : "sdk_not_initialized"
      record.tapToPayReason = record.readerReason
      completion(record)
      return
    }
    let sdk = MobilePaymentsSDK.shared
    let isSandbox = sdk.settingsManager.sdkSettings.environment == .sandbox
    record.sdkInitialized = true
    record.sdkVersion = sdk.settingsManager.sdkSettings.version
    record.environment = isSandbox ? "sandbox" : "production"
    record.authorized = sdk.authorizationManager.state == .authorized

    if !record.authorized {
      record.readerReason = "sdk_not_authorized"
    } else if isSandbox {
      // Square: physical readers cannot be used in the Sandbox; only the mock reader, which this build does not link.
      record.readerReason = "sandbox_has_no_physical_readers"
    } else {
      record.readerStatus = "available"
    }

    if let reason = tapToPayBlocker(record: record, settings: sdk.readerManager.tapToPaySettings) {
      record.tapToPayReason = reason
      completion(record)
      return
    }
    sdk.readerManager.tapToPaySettings.isAppleAccountLinked { linked, error in
      DispatchQueue.main.async {
        let finished = record
        if error != nil {
          finished.tapToPayReason = "apple_account_check_failed"
        } else if !linked {
          finished.tapToPayReason = "apple_account_not_linked"
        } else {
          finished.tapToPayStatus = "available"
        }
        completion(finished)
      }
    }
  }

  /// The first Tap to Pay on iPhone requirement that is missing, or nil when only the Apple account link is left to check.
  private static func tapToPayBlocker(record: CapabilityRecord, settings: TapToPaySettings) -> String? {
    if UIDevice.current.userInterfaceIdiom != .phone { return "not_an_iphone" }
    if !ProcessInfo.processInfo.isOperatingSystemAtLeast(OperatingSystemVersion(majorVersion: 16, minorVersion: 7, patchVersion: 0)) {
      return "ios_version_too_old"
    }
    if !Bundle.main.hasTapToPayEntitlement { return "entitlement_missing" }
    if !record.authorized { return "sdk_not_authorized" }
    if !settings.isDeviceCapable { return "device_not_capable" }
    return nil
  }
}

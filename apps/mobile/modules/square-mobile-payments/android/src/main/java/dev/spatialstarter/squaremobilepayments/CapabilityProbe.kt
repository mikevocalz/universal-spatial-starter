package dev.spatialstarter.squaremobilepayments

import android.content.Context
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.os.Build
import com.squareup.sdk.mobilepayments.MobilePaymentsSdk
import com.squareup.sdk.mobilepayments.settings.Environment

/**
 * Builds the device-side capability report. Each missing requirement gives a
 * stable reason code; nothing here says a payment method works unless the SDK
 * itself reports it can.
 */
object CapabilityProbe {
  fun report(context: Context): CapabilityRecord {
    val record = CapabilityRecord()
    if (!SquareSdkInitializer.isInitialized) {
      val reason = if (SquareSdkInitializer.hasApplicationId) "sdk_not_initialized" else "application_id_missing"
      record.readerReason = reason
      record.tapToPayReason = reason
      return record
    }
    val settings = MobilePaymentsSdk.settingsManager().getSdkSettings()
    val isSandbox = settings.sdkEnvironment == Environment.SANDBOX
    record.sdkInitialized = true
    record.sdkVersion = settings.sdkVersion
    record.environment = if (isSandbox) "sandbox" else "production"
    record.authorized = MobilePaymentsSdk.authorizationManager().authorizationState.isAuthorized

    when {
      !record.authorized -> record.readerReason = "sdk_not_authorized"
      // Square: physical readers cannot be used in the Sandbox; only the mock reader, which this build does not link.
      isSandbox -> record.readerReason = "sandbox_has_no_physical_readers"
      else -> record.readerStatus = "available"
    }

    val blocker = tapToPayBlocker(context, record.authorized)
    if (blocker != null) {
      record.tapToPayReason = blocker
    } else {
      record.tapToPayStatus = "available"
    }
    return record
  }

  /** Square's Tap to Pay on Android requirements: a phone (not a tablet) on Android 9+, with NFC, and the SDK's own device check. */
  private fun tapToPayBlocker(context: Context, authorized: Boolean): String? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P) return "android_version_too_old"
    if (!context.packageManager.hasSystemFeature(PackageManager.FEATURE_NFC)) return "no_nfc"
    val screenLayout = context.resources.configuration.screenLayout and Configuration.SCREENLAYOUT_SIZE_MASK
    if (screenLayout >= Configuration.SCREENLAYOUT_SIZE_LARGE) return "not_a_phone"
    if (!authorized) return "sdk_not_authorized"
    if (!MobilePaymentsSdk.readerManager().tapToPaySettings.isDeviceCapable()) return "device_not_capable"
    return null
  }
}

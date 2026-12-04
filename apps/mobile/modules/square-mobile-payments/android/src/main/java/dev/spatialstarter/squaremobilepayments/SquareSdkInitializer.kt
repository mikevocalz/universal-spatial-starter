package dev.spatialstarter.squaremobilepayments

import android.app.Application
import android.content.pm.PackageManager
import com.squareup.sdk.mobilepayments.MobilePaymentsSdk
import expo.modules.core.interfaces.ApplicationLifecycleListener

/**
 * Initializes Square's Mobile Payments SDK in Application.onCreate, where the
 * SDK requires it (https://developer.squareup.com/docs/mobile-payments-sdk/android).
 * The application id is public; the config plugin writes it to the manifest.
 * With no id the SDK stays uninitialized and every capability says why.
 */
object SquareSdkInitializer : ApplicationLifecycleListener {
  const val APPLICATION_ID_KEY = "dev.spatialstarter.square.APPLICATION_ID"

  @Volatile
  var isInitialized: Boolean = false
    private set

  @Volatile
  var hasApplicationId: Boolean = false
    private set

  override fun onCreate(application: Application) {
    val applicationId = readApplicationId(application) ?: return
    hasApplicationId = true
    MobilePaymentsSdk.initialize(applicationId, application)
    isInitialized = true
  }

  private fun readApplicationId(application: Application): String? {
    val info = application.packageManager.getApplicationInfo(application.packageName, PackageManager.GET_META_DATA)
    return info.metaData?.getString(APPLICATION_ID_KEY)?.trim()?.takeIf { it.isNotEmpty() }
  }
}

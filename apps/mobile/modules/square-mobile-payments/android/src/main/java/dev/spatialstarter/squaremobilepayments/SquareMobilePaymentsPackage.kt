package dev.spatialstarter.squaremobilepayments

import android.content.Context
import expo.modules.core.interfaces.ApplicationLifecycleListener
import expo.modules.core.interfaces.Package

/** Registers the SDK initializer with the app's Application.onCreate (found by Expo autolinking). */
class SquareMobilePaymentsPackage : Package {
  override fun createApplicationLifecycleListeners(context: Context): List<ApplicationLifecycleListener> =
    listOf(SquareSdkInitializer)
}

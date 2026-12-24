package com.sazda

import androidx.core.view.WindowCompat
import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.module.model.ReactModuleInfo
import com.facebook.react.module.model.ReactModuleInfoProvider

private const val NAME = "SazdaSystemBars"

class SystemBarsPackage : BaseReactPackage() {
  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? =
    if (name == NAME) SazdaSystemBars(reactContext) else null

  override fun getReactModuleInfoProvider() = ReactModuleInfoProvider {
    mapOf(NAME to ReactModuleInfo(
      NAME, SazdaSystemBars::class.java.name,
      canOverrideExistingModule = false, needsEagerInit = false,
      isCxxModule = false, isTurboModule = false,
    ))
  }
}

// The app draws the actual paper behind the edge-to-edge navigation bar.
// Only change icon polarity, leaving the system's three-button scrim intact.
class SazdaSystemBars(private val context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context) {
  override fun getName() = NAME

  @ReactMethod
  fun setDarkIcons(dark: Boolean) {
    context.runOnUiQueueThread {
      val window = context.currentActivity?.window ?: return@runOnUiQueueThread
      WindowCompat.getInsetsController(window, window.decorView).isAppearanceLightNavigationBars = dark
    }
  }
}

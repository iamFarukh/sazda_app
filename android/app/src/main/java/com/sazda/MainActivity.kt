package com.sazda

import android.os.Build
import android.os.Bundle
import com.zoontek.rnbootsplash.RNBootSplash
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultReactActivityDelegate
import com.swmansion.rnscreens.fragment.restoration.RNScreensFragmentFactory

class MainActivity : ReactActivity() {

  override fun onCreate(savedInstanceState: Bundle?) {
    supportFragmentManager.fragmentFactory = RNScreensFragmentFactory()
    RNBootSplash.init(this, R.style.BootTheme)
    super.onCreate(savedInstanceState)

    // OxygenOS 12 on the original Nord issues 90 Hz touch callbacks while
    // presenting at 60 Hz. Select the matching mode for this window only.
    if (Build.MODEL == "AC2001" && Build.VERSION.SDK_INT == 31) {
      display?.let { screen ->
        val current = screen.mode
        val stable = screen.supportedModes.firstOrNull {
          it.physicalWidth == current.physicalWidth &&
            it.physicalHeight == current.physicalHeight &&
            it.refreshRate in 59f..61f
        }
        if (stable != null) {
          window.attributes = window.attributes.apply { preferredDisplayModeId = stable.modeId }
        }
      }
    }
  }

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "Sazda"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName)
}

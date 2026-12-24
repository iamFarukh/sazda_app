package com.sazda

import android.app.Application
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.RuntimeExecutor
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import java.util.concurrent.TimeUnit
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this).packages.apply {
          add(SazdaCustomNotificationPackage())
          add(PrayerWidgetPackage())
          add(QiblaCompassPackage())
          add(SystemBarsPackage())
        },
    )
  }

  override fun onCreate() {
    super.onCreate()
    loadReactNative(this)
    ContextCompat.registerReceiver(
      this,
      object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
          val react = reactHost.currentReactContext ?: return
          if (intent.action == Intent.ACTION_TIMEZONE_CHANGED) {
            resetTimeZone(react.runtimeExecutor ?: return)
          }
          react.emitDeviceEvent("SazdaTimeZoneChanged")
        }
      },
      IntentFilter(Intent.ACTION_TIMEZONE_CHANGED).apply {
        addAction(Intent.ACTION_TIME_CHANGED)
        addAction(Intent.ACTION_DATE_CHANGED)
      },
      ContextCompat.RECEIVER_NOT_EXPORTED,
    )
    schedulePrayerWidgetMaintenance()
  }

  private external fun resetTimeZone(executor: RuntimeExecutor)

  private fun schedulePrayerWidgetMaintenance() {
    val constraints = Constraints.Builder().build()
    val req = PeriodicWorkRequestBuilder<PrayerWidgetRefreshWorker>(1, TimeUnit.DAYS)
      .setConstraints(constraints)
      .build()
    WorkManager.getInstance(this).enqueueUniquePeriodicWork(
      "prayer_widget_refresh_daily",
      ExistingPeriodicWorkPolicy.UPDATE,
      req
    )
  }
}

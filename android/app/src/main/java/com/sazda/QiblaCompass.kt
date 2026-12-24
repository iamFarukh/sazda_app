package com.sazda

import android.content.Context
import android.hardware.GeomagneticField
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.view.Surface
import android.view.WindowManager
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.*
import com.facebook.react.uimanager.ViewManager
import kotlin.math.abs
import kotlin.math.atan2
import android.os.SystemClock

class QiblaCompassPackage : ReactPackage {
  override fun createNativeModules(context: ReactApplicationContext): List<NativeModule> =
    listOf(QiblaCompass(context))
  override fun createViewManagers(context: ReactApplicationContext): List<ViewManager<in Nothing, in Nothing>> =
    emptyList()
}

// Use the system's north-referenced sensor fusion. The game rotation vector
// intentionally lacks a north reference and cannot be used for Qibla.
class QiblaCompass(private val context: ReactApplicationContext) :
    ReactContextBaseJavaModule(context), LifecycleEventListener {
  private val sensors = context.getSystemService(Context.SENSOR_SERVICE) as SensorManager
  private var active: SensorEventListener? = null
  private var owner = -1

  init { context.addLifecycleEventListener(this) }

  override fun getName() = "QiblaCompass"

  @ReactMethod
  fun startTracking(session: Int, lat: Double, lon: Double, camera: Boolean, promise: Promise) {
    UiThreadUtil.runOnUiThread {
      stopListening()
      val vector = sensors.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)
        ?: sensors.getDefaultSensor(Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR)
      val declination = GeomagneticField(lat.toFloat(), lon.toFloat(), 0f, System.currentTimeMillis()).declination
      @Suppress("DEPRECATION")
      val rotation = (context.getSystemService(Context.WINDOW_SERVICE) as WindowManager).defaultDisplay.rotation
      // The app locks to portrait. On landscape-native tablets the top of
      // the portrait display is a different device axis.
      val axis = if (rotation == Surface.ROTATION_90 || rotation == Surface.ROTATION_270) 0 else 1
      val sign = if (rotation == Surface.ROTATION_90 || rotation == Surface.ROTATION_180) -1 else 1
      val listener = object : SensorEventListener {
        val matrix = FloatArray(9)
        val gravity = FloatArray(3)
        val field = FloatArray(3)
        var magneticAccuracy = -1
        var previous = Double.NaN
        var previousQuality = -1
        var last = 0L
        override fun onAccuracyChanged(sensor: Sensor, accuracy: Int) = Unit
        override fun onSensorChanged(event: SensorEvent) {
          if (active !== this) return
          if (vector == null) {
            // Some devices expose raw sensors only. Use the same projection
            // and true-north correction for both kinds of sensor.
            val magnetic = event.sensor.type == Sensor.TYPE_MAGNETIC_FIELD
            val values = if (magnetic) field else gravity
            if (magnetic) magneticAccuracy = event.accuracy
            for (i in 0..2) values[i] += 0.35f * (event.values[i] - values[i])
          }
          if (event.timestamp - last < 15_000_000L ||
              SystemClock.elapsedRealtimeNanos() - event.timestamp > 350_000_000L) return
          if (vector != null) {
            SensorManager.getRotationMatrixFromVector(matrix, event.values)
          } else if (!SensorManager.getRotationMatrix(matrix, null, gravity, field)) return
          // Rotation matrix rows are east, magnetic north, up. For the rear
          // lens use -Z. The screen's top (+Y) is singular when held upright.
          val east = if (camera) -matrix[2] else sign * matrix[axis]
          val north = if (camera) -matrix[5] else sign * matrix[3 + axis]
          val pose = if (camera) sign * matrix[6 + axis] else matrix[8]
          val heading = (Math.toDegrees(atan2(east.toDouble(), north.toDouble())) + declination + 360) % 360
          val uncertainty = if (vector != null) event.values.getOrNull(4) ?: -1f else -1f
          val accuracy = if (vector != null) event.accuracy else magneticAccuracy
          val quality = when {
            pose < (if (previousQuality == 2) 0.76f else 0.68f) -> 2
            accuracy < SensorManager.SENSOR_STATUS_ACCURACY_MEDIUM || uncertainty > 0.35f -> 1
            else -> 0
          }
          // Keep a heartbeat for a stationary hold. Ignore subpixel noise
          // and don't stream aimless turns when the phone is tilted.
          val change = abs((heading - previous + 540) % 360 - 180)
          if (previousQuality == quality && (quality != 0 || change < 0.18) &&
              event.timestamp - last < 160_000_000L) return
          previous = heading
          previousQuality = quality
          last = event.timestamp
          context.emitDeviceEvent("SazdaQiblaHeading", Arguments.createMap().apply {
            putInt("session", session)
            putDouble("heading", heading)
            putDouble("time", event.timestamp / 1e6)
            putInt("quality", quality)
          })
        }
      }
      owner = session
      active = listener
      val started = if (vector != null) {
        sensors.registerListener(listener, vector, SensorManager.SENSOR_DELAY_GAME)
      } else {
        val accel = sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
        val magnet = sensors.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD)
        accel != null && magnet != null &&
          sensors.registerListener(listener, accel, SensorManager.SENSOR_DELAY_GAME) &&
          sensors.registerListener(listener, magnet, SensorManager.SENSOR_DELAY_GAME)
      }
      if (!started) stopListening()
      promise.resolve(started)
    }
  }

  @ReactMethod
  fun stop(session: Int) {
    UiThreadUtil.runOnUiThread { if (owner == session) stopListening() }
  }

  private fun stopListening() {
    active?.let { sensors.unregisterListener(it) }
    active = null
    owner = -1
  }
  override fun onHostPause() = stopListening()
  override fun onHostDestroy() = stopListening()
  override fun onHostResume() = Unit
  override fun invalidate() {
    context.removeLifecycleEventListener(this)
    UiThreadUtil.runOnUiThread { stopListening() }
    super.invalidate()
  }
}

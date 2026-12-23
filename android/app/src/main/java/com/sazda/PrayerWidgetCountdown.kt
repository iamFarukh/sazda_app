package com.sazda

import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import org.json.JSONObject

/**
 * Timeline entries store [countdownToNextMs] from
 * `computePrayerWidgetSnapshot(Date(atMs + 1000))`, i.e. one second after the boundary.
 * The wall-clock instant when that countdown hits zero is therefore
 * `(atMs + 1000) + countdownToNextMs`, not `atMs + countdownToNextMs`.
 */
object PrayerWidgetCountdown {
    /** Switch date, rows and state together at the same local-day boundary. */
    fun resolve(raw: String, now: Long = System.currentTimeMillis()): JSONObject {
        val snapshot = JSONObject(raw)
        val timeline = snapshot.optJSONArray("timeline")
        if (timeline != null) {
            for (i in timeline.length() - 1 downTo 0) {
                val entry = timeline.getJSONObject(i)
                if (entry.optLong("atMs") > now) continue
                snapshot.remove("periodNote")
                for (key in entry.keys()) snapshot.put(key, entry.opt(key))
                break
            }
        }
        val today = SimpleDateFormat("dd-MM-yyyy", Locale.US).format(Date(now))
        if (snapshot.optBoolean("isStale") || snapshot.optString("dateKey") != today) {
            snapshot.put("isStale", true)
            snapshot.put("staleLabel", "Open Sazda to refresh prayer times")
            snapshot.put("dateKey", today)
            snapshot.remove("timeline")
            snapshot.remove("periodNote")
            snapshot.put("schedule", org.json.JSONArray(listOf("Fajr","Dhuhr","Asr","Maghrib","Isha")
                .map { JSONObject().put("name", it).put("time12", "—") }))
            snapshot.put("highlight", "")
            snapshot.put("countdownLabelMin", "—")
        }
        return snapshot
    }

    fun segmentEndWallTimeMs(atMs: Long, countdownToNextMs: Long): Long {
        if (countdownToNextMs <= 0L) return atMs
        return atMs + 1000L + countdownToNextMs
    }
}

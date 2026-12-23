# Prayer and reading correctness

## Prayer data flow

- Start with src/hooks/usePrayerTimesHome.ts, src/store/prayerLocationStore.ts, src/services/location/prayerLocationGps.ts and src/services/prayerTimesApi.ts. Follow saved coordinates, permissions, location freshness, device time zone, calculation preferences and daily query keys. Preserve manual settings and clearly distinguish approximate or unavailable locations.
- src/features/prayerCalc/regional.ts and index.ts govern regional defaults and calculations. Keep automatic selection and user overrides distinct, including Asr school. Verify cache invalidation on region, coordinates, day, zone, method and school changes. Jaipur and Asia/Kolkata are test cases only. Never hardcode a city, clock, prayer time or school for all users. Check device zone versus selected location when testing travel.
- src/utils/prayerSchedule.ts computes the actual prayer state using yesterday, today and tomorrow. src/screens/home/homePrayerFocus.ts chooses the headline. Keep canonical Dhuhr keys separate from the display label Zohar. The prominent time can be a current start time while the countdown always points forward.
- Preserve the short just-started state, Fajr ending at sunrise, sunrise waiting guidance, late Asr guidance, unlogged Isha and tomorrow's Fajr after Isha. Before midnight and after midnight must refer to the same upcoming Fajr when appropriate. A time such as 10 PM alone cannot determine the correct card. Inspect the schedule, prayer mark and date.
- HomePrayerTimesList and PrayerAction own preview and tracking interactions. A hold previews a prayer, release or blur restores live time. Keep previews out of reminders, widgets, saved times and completion state. Check the correct prayer day when logging Isha after midnight.
- Cross-check src/hooks/usePrayerWidgetSnapshot.ts, src/features/prayerWidget, src/services/notifications and native widget code when changing timing. Compare with the app at boundaries. Avoid changing the user's alarms, location, account or prayer history merely to demonstrate a test.

## Regression cases

Test a minute before, at and after each prayer, sunrise and its waiting interval, midnight, offline start, stale caches, denied permission, manual override, travel, timezone changes and app foreground restoration. Use controlled dates in tests. Check regionalPrayer, prayerLocation, prayerSchedule, prayerTimesCache, prayerHeroAmbient, prayerDelivery and homePrayerHero suites.

## Quran and account data

Preserve original Arabic text, translation identity, surah and ayah numbering, reciter settings, bookmarks and resume progress. Verify offline versus streamed capabilities. Keep reading progress separate from playing audio. Check guest, signed-in and cloud merge behavior without overwriting local data. See src/store/offlineQuranDownloadStore.ts, src/services/offlineQuran, src/services/quran/QuranSoundPlayer.ts and the Quran and accountSync tests. Check per-surah download, pause, resume, removal, failure and retry when touching offline code.

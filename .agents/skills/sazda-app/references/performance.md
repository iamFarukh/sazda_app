# Build and device profiling

## Local workflow

Read package.json and lockfile for live versions. At handoff the project used React Native 0.89.1, React 19.3.0, Reanimated 4.8.1, Worklets 0.14.2, React Navigation 7 and Node 24 via .nvmrc. Android builds used JDK 17. Use npm ci for a clean setup when dependencies are missing and the lockfile matches. Preserve patch-package postinstall. Avoid reinstalling a working environment for a UI edit.

From the repository root run these checks as applicable.

```sh
node --version
java -version
npx tsc --noEmit --pretty false
npm run lint
npm test -- --runInBand --watchman=false
git diff --check
adb devices -l
```

Use npm start and npm run android for development. For performance compare standalone release variants on the same authorized device. The app currently signs the local release variant with a debug key. Do not distribute it as a production build. The short path is npm run android:perf with a single target. The explicit procedure below assumes a connected ARM64 phone, Unix shell, configured Android SDK and authorization to install the app. Replace the placeholder using adb devices and verify the ABI first.

```sh
export ANDROID_SERIAL='REPLACE_WITH_SELECTED_DEVICE'
adb -s "$ANDROID_SERIAL" shell getprop ro.product.cpu.abi
(cd android && ./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a --console=plain)
adb -s "$ANDROID_SERIAL" install -r android/app/build/outputs/apk/release/app-release.apk
adb -s "$ANDROID_SERIAL" shell am start -n com.sazda/.MainActivity
```

Stop on a failed build or install. Preserve data and resolve signing conflicts without uninstalling. Check the screen is awake and Sazda is foreground. If locked or input is blocked, ask the owner to unlock or interact. Avoid changing global display settings, device permissions or GPS. Verify iOS separately when affected.

## Repeatable benchmark

Use the same phone, release variant, display mode, location state and gestures. Note thermal and power conditions, build identity, cold versus warm and refresh rate. Wait for Home to settle. Reset counters separately for each scenario, perform the interaction, then save results outside the repo.

```sh
adb -s "$ANDROID_SERIAL" shell dumpsys gfxinfo com.sazda reset
# Perform one scenario here before collecting.
out=$(mktemp)
adb -s "$ANDROID_SERIAL" shell dumpsys gfxinfo com.sazda framestats > "$out"
head -20 "$out"
```

1. Record three seconds idle. Check ambient motion, foreground recovery and battery cost.
2. Perform three pairs of upward and downward Home drags, each about 650 ms with a quarter-second pause. Start in a safe scroll area. Check clock collapse, return and tap-to-expand.
3. Run Home → Quran → Home → Tools → Home three times, waiting about 860 ms after each tap. Repeat after the tabs have loaded. Verify actual destinations and return to Home. Do not replay coordinates across devices or tap outside the app.
4. Report total and late frames, median, p95, p99 and input latency separately. Inspect a trace for slow events. A 60 Hz frame takes about 16.7 ms, 90 Hz about 11.1 ms. Scripted input and the Android graphics counters do not measure perceived response by themselves. Check physical swipes as well.

## Decisions to preserve or retest

- Reanimated's ANDROID_SYNCHRONOUSLY_UPDATE_UI_PROPS flag is in package.json. Native rebuilds are needed after flag changes. Prefer UI-thread shared values and transforms or opacity. Avoid React state, changing layout, filesystem calls and JS callbacks per frame. Keep hit testing separate from continuously animated opacity. Verify transformed touch targets.
- PrayerLandscape uses one foreground, focused ambient clock at roughly 30 Hz for slow decoration. Pause it while scrolling, during quiet-mode transitions, offscreen and under reduced motion. Scrolling itself follows native scroll input. Batch SVG paths by opacity. Cache only measured wins. Large hardware textures cost memory and can make returning to tabs slower.
- Home and Tools share src/hooks/useCountdownClock.ts. Keep second ticks local, align to wall time and stop on blur or background. The prayer schedule updates at minute boundaries. With saved coordinates, refresh GPS during idle. Qibla pulse animations cancel on blur.
- Android AppTabs keeps views mounted and disables freeze on blur. The bottom-tabs patch hides inactive attached scenes with opacity rather than zIndex or display: 'none'; both alternatives cost a full tab reattach or relayout per switch on Fabric. Avoid useIsFocused in whole screens; use useFocusEffect or a small focused leaf. Measure tabs by worst frame per tap in a trace, not gfxinfo late-frame percentage. The dock has stable dimensions, Android elevation and a transform-based indicator. Avoid expensive live background capture on Android. Verify inactive views stay quiet and check memory. Other platforms have their own behavior.
- Quran and Profile share an initial offline index scan, scheduled during idle. The manager can refresh explicitly. Directory listings already contain file sizes. Recurse into directories and avoid one native stat call per file. Keep the initial scan retryable after failure.
- android/app/src/main/java/com/sazda/MainActivity.kt selects an available same-resolution 60 Hz display mode for AC2001 on API 31 only. A refresh-rate hint alone failed to stabilize touch cadence. The mode ID is looked up at runtime and scoped to the window. No global setting is changed. This caps the app on that configuration. Re-test on hardware before broadening, removing or changing it.

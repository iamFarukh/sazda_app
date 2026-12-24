# Sazda Android navigation and sun theme

Engineering review, 24 December 2026

## Findings and implementation

| Area | Finding | Change |
| --- | --- | --- |
| Dock input | The old touch handler immediately failed after drawing a wash. Pressable then determined selection in JavaScript. There was no continuous drag. | A native Gesture Handler recognizer owns the touch from down to release. Reanimated worklets track a fractional slot, animate static SVG layers and labels, and settle the marker. Only crossings, holds and commits need JS callbacks. A canceled drag returns to the accepted destination. |
| Navigation | Android keeps visited stacks attached to preserve layout and scroll state. Preloading every root also retains list and artwork memory. | Keep the existing React Navigation history, fade, patch and reader routes. Skip speculative preloading on devices Android classifies as low RAM. Their first visits may take longer. |
| Theme | A minute timer and boolean night flag could only select two palettes. Home and its dock resolved colors separately, including in fixed modes. | Resolve Auto before the first navigation render. Share a single palette through the app root. Home keeps local prayer previews. Explicit reader paper and Light, Dark and System settings take precedence. |
| Solar data | Extra prayer observers duplicated work already owned by the app. Device clock changes could leave a timer stale. | Read existing matching prayer queries, the saved prayer window, then the local calculation. Use a clock estimate if none is valid. Recalculate on time, date, zone, location, calculation, cache and foreground events. Suspend the timer in the background and outside Auto. |
| Idle notifications | The welcome scheduler polled every 15 seconds before the welcome had been sent. Disabled query observers also created timers in the test harness. | Mount delivery queries only on onboarding or notification enablement. Cancel pending delivery on disable. |
| Graphics and background work | Home already gates ambient motion on focus, app state and reduced motion. Qibla already stops its listener and watchdog on blur. The Android dock uses a solid fill. | Retain those paths. Avoid live blur, raster snapshots, a second navigation stack, additional permissions and new libraries. No Motorola-specific refresh cap was added. |

The existing dock and five evenly sized targets support translation, opacity and color interpolation directly. A Skia renderer or a platform tab replacement would add integration work with nested navigation, accessibility and retained screens. No comparative GPU benchmark was available to justify that change. The project’s local Open UI examples 1188853640 and 1898572494 informed the fixed rail and separate selection feedback. The spring and hold timing are Sazda choices.

## Appearance

Auto uses thirteen color anchors from deep night through dawn, daylight, sunset and late night. Sunrise and sunset anchor the day. Fajr and Isha shape the ramps when valid. Missing timing data falls back to an approximate 06:00–18:00 day for appearance only, labeled in Profile. Prayer times, reminders and history never use that estimate.

The app schedules individual color steps, with more samples near dawn and dusk. A palette change can update mounted theme consumers, including inactive tabs. The background animation is brief. Ink changes polarity at the brightness crossover, with no background tween across that boundary. Small changes are animated on primary paper surfaces and the dock when motion is enabled. Some illustrations, onboarding art and independent reader themes retain their own colors.

## Local verification

| Check | Previous | Updated |
| --- | ---: | ---: |
| Solar callbacks in 24 foreground hours | 1,440 from the old minute interval | 99 in the simulated winter day |
| Idle welcome polling while unsent | Every 15 seconds | No pending timers in the idle test |
| Optimized Hermes bytecode, same Android bundle options | 12,232,963 bytes | 12,264,268 bytes |

The timer results describe scheduling. They cannot predict battery savings or frame times. The previous boolean flag only changed twice on a typical day, so the richer theme deliberately publishes more color changes even with fewer clock checks. Bytecode grew by 31,305 bytes, about 0.26%. This size excludes assets and native code.

- All 262 Jest tests passed in 37 suites. Gesture tests simulate callbacks, including hold, reversal, cancellation, reduced motion and duplicate input. They do not exercise native touch dispatch.
- Summer and winter simulations checked all scheduled states against a 4.5 to 1 contrast threshold for the tested text, controls and surfaces. These checks include the previous paper where a fade is enabled. They do not establish contrast for every composite pixel.
- TypeScript passed. ESLint returned 61 warnings and no errors. Changed files passed whitespace checks. A pre-existing whitespace warning remains in the bottom-tabs patch.
- Android Metro bundling in production mode and optimized Hermes compilation passed. The changed Kotlin sources compiled separately with cached Android and React Native dependencies. Gradle's file-lock service and ADB's listener could not open sockets in this workspace. No APK was assembled or installed during this review.

## Device verification still needed

The intermittent Motorola stutter has no confirmed device trace. The older OnePlus measurements in the project handoff used a different build and device. No current latency, frame-rate, memory or power claim follows from them.

1. Compare standalone release builds on the same Motorola under the same refresh mode, thermal conditions and account state. Preserve existing data. Separate cold visits and warm switches.
2. Record Perfetto FrameTimeline, UI thread, RenderThread and JS activity for three Home → Quran → Home → Tools → Home cycles. Also trace rapid reversals, a held drag across all five tabs, a canceled release, back, and retap-to-top during loading. Check input-to-present latency and the worst frame per action. Frame budgets are 16.67, 11.11 and 8.33 ms at 60, 90 and 120 Hz.
3. Compare memory after first launch, after visiting all tabs and after repeated cycles. Check background CPU, hidden sensor activity, prolonged idle power and interactions during a scheduled color change. Include low-RAM hardware.
4. Check TalkBack, haptics, larger font settings, reduced motion, gesture and three-button navigation, offline launch, travel, midnight and foreground recovery. Check iOS separately.

## Code map

- Dock and gesture logic live in SazdaBottomTabBar and useDockGesture. AppTabs and PrepareTabs own scene behavior.
- Solar sampling, contrast and scheduling live in solarTheme, skyNight and skyNightStore. AppProviders and useThemePalette provide the shared palette.
- Home, Quran, Tools, Qibla, Profile, TabWindow, Zakat controls and the readers consume the palette. MainApplication and SazdaSystemBars handle Android clock events and navigation icons.
- WelcomeContextNotificationScheduler handles the one-time welcome. The app tests cover scheduling, preferences, gesture decisions and preloading.

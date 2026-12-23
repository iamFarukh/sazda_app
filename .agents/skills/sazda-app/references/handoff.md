# Where work stopped

The owner wants a calm, polished Islamic app with real-device responsiveness. The latest engineering focus was bottom-tab switching on a physical OnePlus Nord AC2001 running Android 12, API 31. An ARM64 standalone release-variant build with the tab fix is installed locally. The workstation's Metro process or connected phone may no longer be available. Rediscover both.

## Evidence from the same phone

Earlier gfxinfo runs brought Home scrolling from 93% late frames to about 3–5%, with p95 16–17 ms. Recheck after changes.

The gfxinfo late-frame percentage misleads for tab switching. Home's ambient decoration and the CPU clocking down while idle inflate it. Use the worst main-thread frame after each tap from a Perfetto trace instead. Twelve taps over Home, Quran and Tools, release builds measured back to back:

| Build | Mean worst frame per tap | Worst tap |
| --- | ---: | ---: |
| Before the tab fix | 59.2 ms | 116.1 ms |
| Tab fix | 16.5 ms | 26.6 ms |

Home, Quran, Tools and Profile rendered correctly after the fix. iOS, Qibla behavior, memory after cycling all tabs, and other Android devices were not measured.

The last check passed 141 tests in 23 suites and TypeScript. ESLint reported 115 warnings and zero errors.

## What fixed tab switching

- patches/@react-navigation+bottom-tabs+7.24.0.patch: when scenes stay attached without a transition, inactive tabs are hidden with opacity 0 and remain STATE_ON_TOP. Upstream swapped zIndex, which made Fabric detach and reattach the whole tab, and the disabled Screen fallback toggled display: 'none', which re-laid out and redrew the whole tab. Fabric maps display: 'none' to INVISIBLE, which also throws away display lists. A native INVISIBLE wrapper was tried and was slower. Hidden scenes keep pointerEvents 'none' from upstream.
- Screens no longer re-render on focus. useIsFocused was replaced with useFocusEffect in Home, PrayerLandscape, useCountdownClock and usePrayerTimesHome. Status bar focus lives in src/components/atoms/FocusedStatusBar.tsx. AppTabs memoizes its option objects.

## Next performance task if requested

1. Check memory after cycling all five tabs, and confirm hidden tabs stop timers, sensors and decorative work. Test rapid repeated presses, Android back and scroll retention.
2. Compare against another Android phone and iOS before generalizing the Nord workaround. Re-check the patch when upgrading @react-navigation/bottom-tabs.
3. Tests to start with live in __tests__ under bottomNavigation, homeActions, homeArrival, homeHeaderMotion, homePrayerHero, offlineQuranStorage and quranMotion.

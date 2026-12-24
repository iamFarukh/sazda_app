import { memo, useEffect, useCallback, useMemo, useRef, useState } from 'react';
import {
  AppState,
  RefreshControl,
  Pressable,
  BackHandler,
  Platform,
  useWindowDimensions,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  LinearTransition,
  withTiming,
  Easing,
  useAnimatedScrollHandler,
  useDerivedValue,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  useNavigation,
  useFocusEffect,
  useScrollToTop,
  type NavigationProp,
} from '@react-navigation/native';
import { Bell, ChevronDown } from 'lucide-react-native';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { HomeLocationBar } from '../../components/molecules/HomeLocationBar/HomeLocationBar';
import { LocationSettingsSheet } from '../../components/molecules/LocationSettingsSheet/LocationSettingsSheet';
import { usePrayerTimesHome } from '../../hooks/usePrayerTimesHome';
import { usePrayerWidgetSnapshot } from '../../hooks/usePrayerWidgetSnapshot';
import type {
  HomeStackParamList,
  MainTabParamList,
} from '../../navigation/types';
import { hijriLabel } from '../../utils/hijriCalendar';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import { hapticLight } from '../../utils/appHaptics';
import { dayjs } from '../../utils/dayjs';
import {
  HomePrayerHeroAnimated,
  PrayerGuidance,
} from './HomePrayerHeroAnimated';
import { HomePrayerTimesList } from './HomePrayerTimesList';
import { ReadingResume } from './ReadingResume';
import { DailyAyah } from './DailyAyah';
import { MotionPressable } from '../../components/atoms/MotionPressable';
import { FocusedStatusBar } from '../../components/atoms/FocusedStatusBar';
import { usePrayerTrackerStore } from '../../store/prayerTrackerStore';
import { useHijriStore } from '../../store/hijriStore';
import { headerClearance } from './homeHeaderMotion';
import { homePrayerFocus } from './homePrayerFocus';
import { useHomeArrival } from '../../navigation/HomeArrival';
import { phase } from '../onboarding/journeyMotion';
import { motion } from '../../theme/motion';
import { formatHhmmTo12h } from '../../utils/prayerTimesDisplay';
import { type DailyPrayerName } from '../../utils/prayerSchedule';
import {
  sanctuary,
  HomePaperProvider,
  homePaper,
  useHomeDock,
} from './homeTheme';
import { useThemePalette } from '../../theme/useThemePalette';
import { solarLight } from '../../utils/prayerHeroAmbient';
import { nightPaper } from '../../theme/skyNightStore';

const Header = memo(function HeaderView({
  city,
  date,
  onLocation,
  ink,
  secondary,
}: {
  city: string | null;
  ink: string;
  secondary: string;
  date: string;
  onLocation: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const narrow = width < 378 || fontScale > 1.18;
  const nav = useNavigation<NavigationProp<HomeStackParamList>>();
  const tabs = nav.getParent<NavigationProp<MainTabParamList>>();
  const offset = useHijriStore(s => s.offset);
  const lunar = useMemo(() => hijriLabel(date, offset), [date, offset]);
  const [d, m, y] = date.split('-').map(Number);
  const gregorian = dayjs(new Date(y, m - 1, d)).format('ddd, D MMM');
  return (
    <View
      style={[
        s.nav,
        {
          paddingTop: insets.top + 8,
          paddingLeft: insets.left + (narrow ? 14 : 20),
          paddingRight: insets.right + (narrow ? 14 : 20),
        },
      ]}
    >
      <MotionPressable
        accessibilityRole="button"
        accessibilityLabel={`Hijri calendar, ${gregorian}${
          lunar ? ', ' + lunar : ''
        }`}
        onPress={() => nav.navigate('HijriCalendar')}
        style={s.calendar}
      >
        <View style={s.dateLine}>
          <Text style={[s.date, { color: ink }]} maxFontSizeMultiplier={1.3}>
            {gregorian}
          </Text>
          <ChevronDown color={secondary} size={15} />
        </View>
        {!!lunar && (
          <Text
            style={[s.lunar, { color: secondary }]}
            maxFontSizeMultiplier={1.3}
          >
            {lunar}
          </Text>
        )}
      </MotionPressable>
      <View style={s.city}>
        {!!city && (
          <HomeLocationBar ink={ink} cityLabel={city} onPress={onLocation} />
        )}
      </View>
      <MotionPressable
        accessibilityRole="button"
        accessibilityLabel="Adhan settings"
        onPress={() =>
          tabs?.navigate('ProfileTab', {
            screen: 'AdhanSettings',
            initial: false,
          })
        }
        style={[s.hit, { borderColor: ink + '4D' }]}
        pressedScale={0.91}
      >
        <Bell size={20} color={ink} />
      </MotionPressable>
    </View>
  );
});

export function HomeScreen() {
  const { scheme, auto, solar } = useThemePalette();
  const bottom = useBottomTabBarHeight();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const body = useHomeArrival(0.42, 0.96, 21);
  const dock = useHomeArrival(0.52, 1, 12);
  const [held, setHeld] = useState<DailyPrayerName | null>(null);
  const [locationOpen, setLocationOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const openLocation = useCallback(() => setLocationOpen(true), []);
  const scroll = useSharedValue(0);
  const [quiet, setQuiet] = useState(false);
  const { height } = useWindowDimensions();
  const compact = height - insets.top - bottom < 735;
  // Keep the layout fixed. The illustration and sheet travel together and
  // either direction can be interrupted by tapping again.
  const silence = useSharedValue(0);
  useEffect(() => {
    silence.value = reduced
      ? Number(quiet)
      : withTiming(Number(quiet), {
          duration: 690,
          easing: Easing.bezier(...motion.reveal),
        });
  }, [quiet, silence, reduced]);
  const sheetTop = useSharedValue(0);
  const sheet = useAnimatedStyle(() => ({
    transform: [
      { translateY: silence.value * Math.max(0, height - sheetTop.value + 22) },
    ],
  }));
  // Focus effects instead of useIsFocused: a tab switch must not re-render
  // the whole Home tree. Leaving Home resets the transient presentation.
  useFocusEffect(
    useCallback(
      () => () => {
        setQuiet(false);
        setHeld(null);
      },
      [],
    ),
  );
  useFocusEffect(
    useCallback(() => {
      if (!quiet) return;
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        setQuiet(false);
        return true;
      });
      return () => back.remove();
    }, [quiet]),
  );
  const onScroll = useAnimatedScrollHandler(event => {
    scroll.value = event.contentOffset.y;
  });
  const feed = useRef<Animated.ScrollView>(null);
  const scrollTarget = useMemo(
    () => ({
      current: {
        scrollToTop: () => feed.current?.scrollTo({ y: 0, animated: !reduced }),
      },
    }),
    [reduced],
  );
  useScrollToTop(scrollTarget);
  const clearance = useDerivedValue(() =>
    headerClearance(sheetTop.value - 22 - scroll.value - insets.top, reduced),
  );
  const statusWash = useAnimatedStyle(() => ({ opacity: 1 - clearance.value }));
  const fadeNav = useAnimatedStyle(() => ({
    opacity: 1 - phase(scroll.value, 0, 54),
  }));
  // Keep the hit-test update separate from the per-frame opacity fast path.
  const showHeader = useDerivedValue(() => scroll.value < 51);
  const headerTouch = useAnimatedStyle(() => ({
    pointerEvents: showHeader.value ? ('auto' as const) : ('none' as const),
  }));
  // Prayer boundaries are timed to the minute. The countdown owns its seconds.
  const times = usePrayerTimesHome();
  const {
    todayDateKey,
    todayTimings,
    tomorrowTimings,
    yesterdayTimings,
    hero,
    coords,
    locationCityLabel,
    locating,
    locationAction,
    locationError,
    permissionDenied,
    locationStatus,
  } = times;
  usePrayerWidgetSnapshot(
    todayDateKey,
    todayTimings,
    tomorrowTimings,
    yesterdayTimings,
  );
  const locate = async () => {
    setBusy(true);
    try {
      await times.requestLocation();
    } finally {
      setBusy(false);
    }
  };
  // A preview is purely visual. Widgets and alerts always use the live schedule.
  useEffect(() => {
    setHeld(null);
    const sub = AppState.addEventListener('change', state => {
      if (state !== 'active') setHeld(null);
    });
    return () => sub.remove();
  }, [todayDateKey]);
  const preview =
    hero && todayTimings && held
      ? { name: held, time: formatHhmmTo12h(todayTimings[held]) }
      : undefined;

  const instant = times.clockTime;
  const live = useMemo(
    () => solarLight(todayTimings, new Date(instant)),
    [todayTimings, instant],
  );
  const light = useMemo(
    () =>
      held && hero ? solarLight(todayTimings, new Date(instant), held) : live,
    [instant, todayTimings, held, hero, live],
  );
  const ink = light?.ink ?? sanctuary.ink;
  const secondary = light?.secondary ?? sanctuary.accent;
  const night = auto && preview && light ? light.night >= nightPaper : null;
  const c = useMemo(
    () =>
      night === null
        ? solar?.home ?? homePaper(scheme === 'dark', 0)
        : homePaper(false, light?.night ?? 0),
    [scheme, solar, night, light?.night],
  );
  useFocusEffect(
    useCallback(() => {
      const dockState = useHomeDock.getState();
      if (dockState.night !== night || dockState.quiet !== quiet)
        useHomeDock.setState({ night, quiet });
    }, [night, quiet]),
  );
  useEffect(
    () => () => useHomeDock.setState({ quiet: false, night: null }),
    [],
  );
  const dateKey = todayDateKey.split('-').reverse().join('-');
  const active = hero?.currentSalahRow;
  const mark = usePrayerTrackerStore(s =>
    active ? s.byDay[dateKey]?.[active] : undefined,
  );
  const display = hero && homePrayerFocus(hero, mark, preview);

  const sky = light?.shade ?? sanctuary.paper;
  const city =
    coords && !locating && locationStatus !== 'Current location'
      ? `${locationStatus.split(' ')[0]} · ${locationCityLabel}`
      : locationCityLabel;
  return (
    <HomePaperProvider value={c}>
      <View style={[s.safe, { backgroundColor: c.paper }]}>
        <FocusedStatusBar
          barStyle={
            light && !light.lightText ? 'dark-content' : 'light-content'
          }
        />
        <Animated.ScrollView
          ref={feed}
          scrollEnabled={!quiet}
          accessibilityElementsHidden={quiet}
          importantForAccessibility={quiet ? 'no-hide-descendants' : 'auto'}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={onScroll}
          contentContainerStyle={s.container}
          refreshControl={
            <RefreshControl
              progressViewOffset={insets.top}
              enabled={!!coords && !quiet}
              refreshing={refreshing}
              onRefresh={async () => {
                if (!coords || refreshing) return;
                setRefreshing(true);
                hapticLight();
                try {
                  await times.refetchPrayers();
                } finally {
                  setRefreshing(false);
                }
              }}
              tintColor={ink}
              colors={[c.accent]}
            />
          }
        >
          <HomePrayerHeroAnimated
            times={times}
            light={light}
            live={live}
            quiet={quiet}
            silence={silence}
            onQuiet={() => {
              setQuiet(!quiet);
              if (!quiet) feed.current?.scrollTo({ y: 0, animated: !reduced });
            }}
            mark={mark}
            preview={preview}
            scroll={scroll}
            compactLayout={compact}
            topInset={insets.top}
            clearance={clearance}
            onExpand={scrollTarget.current.scrollToTop}
          >
            <Animated.View style={[fadeNav, headerTouch]}>
              <Header
                date={todayDateKey}
                ink={ink}
                secondary={secondary}
                city={coords ? city : 'Settings'}
                onLocation={openLocation}
              />
            </Animated.View>
          </HomePrayerHeroAnimated>
          <Animated.View
            onLayout={event => {
              sheetTop.value = event.nativeEvent.layout.y;
            }}
            style={[s.container, body]}
          >
            <Animated.View
              accessibilityElementsHidden={quiet}
              importantForAccessibility={quiet ? 'no-hide-descendants' : 'auto'}
              pointerEvents={quiet ? 'none' : 'auto'}
              style={[
                s.body,
                sheet,
                !reduced && (!solar || solar.fadePaper) && tint,
                { backgroundColor: c.paper },
              ]}
            >
              <View
                style={[
                  s.column,
                  {
                    paddingHorizontal: 18 + Math.max(insets.left, insets.right),
                  },
                ]}
              >
                {coords && todayTimings && (
                  <HomePrayerTimesList
                    key={todayDateKey}
                    compact={compact}
                    dateKey={dateKey}
                    previousIshaUntil={
                      hero?.currentPeriod === 'Night' && yesterdayTimings
                        ? hero.nextPrayerAt.getTime()
                        : undefined
                    }
                    onSettings={openLocation}
                    selected={display?.selected}
                    timings={todayTimings}
                    active={hero?.currentSalahRow ?? null}
                    onPreview={setHeld}
                    preview={preview?.name}
                  />
                )}
                <PrayerGuidance times={times} color={c.muted} />
              </View>
              <Animated.View
                layout={
                  reduced
                    ? undefined
                    : LinearTransition.duration(520).easing(
                        Easing.bezier(...motion.soft),
                      )
                }
                style={[s.reading, { paddingBottom: bottom - 6 }]}
              >
                <View
                  style={[
                    s.column,
                    {
                      paddingHorizontal:
                        21 + Math.max(insets.left, insets.right),
                    },
                  ]}
                >
                  <ReadingResume />
                  <DailyAyah date={todayDateKey} />
                </View>
              </Animated.View>
            </Animated.View>
          </Animated.View>
        </Animated.ScrollView>
        {quiet && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Show prayer times"
            style={StyleSheet.absoluteFill}
            onPress={() => setQuiet(false)}
          />
        )}
        {!quiet && (
          <Animated.View
            renderToHardwareTextureAndroid
            pointerEvents="none"
            style={[
              s.dock,
              dock,
              {
                height: bottom + 12,
                backgroundImage: `linear-gradient(to bottom, ${c.paper}00, ${c.paper} 40%)`,
              },
            ]}
          />
        )}
        {display && !quiet && (
          <Animated.View
            renderToHardwareTextureAndroid
            pointerEvents="none"
            style={[
              s.wash,
              statusWash,
              {
                height: insets.top + 10,
                backgroundImage: `linear-gradient(to bottom, ${sky} 0%, ${sky}D4 58%, ${sky}00 100%)`,
              },
            ]}
          />
        )}
        <LocationSettingsSheet
          visible={locationOpen}
          onClose={() => setLocationOpen(false)}
          busy={busy || locating}
          onUseCurrentLocation={locate}
          actionLabel={locationAction}
          day={todayDateKey}
          currentTimes={todayTimings}
          status={locationStatus}
          error={
            locationError ??
            (permissionDenied
              ? 'Location access is off. Enable it to update your city.'
              : null)
          }
        />
      </View>
    </HomePaperProvider>
  );
}

const tint = {
  transitionProperty: 'backgroundColor',
  transitionDuration: 280,
} as const;
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: sanctuary.paper },
  container: { flexGrow: 1 },
  body: {
    flexGrow: 1,
    marginTop: -22,
    borderTopLeftRadius: 29,
    borderTopRightRadius: 29,
    paddingTop: 8,
  },
  reading: { flexGrow: 1, borderTopLeftRadius: 30, borderTopRightRadius: 30 },
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  wash: { position: 'absolute', top: 0, left: 0, right: 0 },
  column: { width: '100%', maxWidth: 620, alignSelf: 'center' },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    gap: 9,
  },
  city: { flex: 1, alignItems: 'flex-end' },
  calendar: {
    minHeight: 48,
    maxWidth: '51%',
    justifyContent: 'center',
    gap: 3,
  },
  dateLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  date: {
    ...getFontConfig(fontFamilies.headline, '700'),
    fontSize: 18,
    color: sanctuary.ink,
    letterSpacing: -0.3,
    includeFontPadding: false,
    paddingVertical: Platform.OS === 'android' ? 1.3 : 0,
  },
  lunar: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 13,
    color: sanctuary.accent,
  },
  hit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#FFFFFF26',
    borderRadius: 24,
  },
});

import { motion } from '../../theme/motion';
import { useThemePalette } from '../../theme/useThemePalette';
import { memo, useCallback, useMemo, useRef, type ComponentRef } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  useFocusEffect,
  useNavigation,
  useScrollToTop,
  type NavigationProp,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Animated, {
  useSharedValue,
  useReducedMotion,
  useAnimatedScrollHandler,
} from 'react-native-reanimated';
import dayjs from 'dayjs';
import { useLocalDay } from '../../hooks/useLocalDay';
import { HardDriveDownload, MoonStar, Check } from 'lucide-react-native';
import { FocusedStatusBar } from '../../components/atoms/FocusedStatusBar';
import { MotionPressable } from '../../components/atoms/MotionPressable';
import { hero, HeroCopy, TabTitle } from '../../components/organisms/TabHero';
import type {
  MainTabParamList,
  ProfileStackParamList,
} from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { useProfileStore } from '../../store/profileStore';
import { useTasbeehStore } from '../../store/tasbeehStore';
import { usePrayerTrackerStore } from '../../store/prayerTrackerStore';
import { useQuranProgressStore } from '../../store/quranProgressStore';
import {
  ensureOfflineQuranIndex,
  useOfflineQuranDownloadStore,
} from '../../store/offlineQuranDownloadStore';
import { pullAndMergePrayer } from '../../services/firebase/prayerTrackerCloudSync';
import { pullAndMergeTasbeeh } from '../../services/firebase/tasbeehCloudSync';
import {
  computeStreak,
  countTodayProgress,
  longestFajrStreak,
  PRAYERS_PER_DAY,
} from '../../utils/prayerTrackerStats';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import { sanctuary as sky, useHomeTheme } from '../home/homeTheme';
import { ProfilePortrait } from './ProfilePortrait';
import { ProfileRow, profileType as textStyle } from './ProfileRow';
import {
  AccountSettings,
  AppearanceSettings,
  PrayerSettings,
  QuranSettings,
} from './ProfileSettings';

type ProfileNav = NativeStackNavigationProp<
  ProfileStackParamList,
  'ProfileMain'
>;

// Only the download row subscribes to progress, rounded to what is displayed.
const OfflineRow = memo(function OfflineLibrary() {
  const nav = useNavigation<ProfileNav>();
  const job = useOfflineQuranDownloadStore(s => s.job);
  const saved = useOfflineQuranDownloadStore(s => s.surahsCompleted);
  const percent = useOfflineQuranDownloadStore(s =>
    s.job === 'running' ? Math.min(100, Math.round(s.progress01 * 100)) : 0,
  );
  const mb = useOfflineQuranDownloadStore(s =>
    s.job === 'completed' ? Math.round(s.storageBytes / 1048576) : 0,
  );
  const queued = useOfflineQuranDownloadStore(s => s.queue.length);
  const detail =
    job === 'running'
      ? `Downloading · ${percent}%`
      : job === 'paused'
      ? 'Download paused · Resume'
      : job === 'error'
      ? 'Download interrupted · Retry'
      : saved === 114
      ? `All 114 surahs saved${mb ? ' · ' + mb + ' MB' : ''}`
      : queued
      ? `${queued} queued · ${saved} saved`
      : saved
      ? `${saved} of 114 surahs downloaded`
      : 'Arabic and Kanzul Iman included';
  return (
    <ProfileRow
      icon={HardDriveDownload}
      title="Offline Quran"
      detail={detail}
      onPress={() => nav.navigate('OfflineQuran')}
    />
  );
});

function Stat({
  value,
  label,
  open,
}: {
  value: number;
  label: string;
  open: () => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  return (
    <MotionPressable
      style={width / fontScale < 325 ? s.statRow : s.stat}
      onPress={open}
      accessibilityLabel={`${label}, ${value}`}
    >
      <Text style={s.value}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </MotionPressable>
  );
}

function Goal({
  title,
  value,
  target,
}: {
  title: string;
  value: number;
  target: number;
}) {
  const c = useHomeTheme();
  const complete = value >= target;
  return (
    <View
      style={s.goal}
      accessible
      accessibilityLabel={`${title}, ${value} of ${target}${
        complete ? ', achieved' : ''
      }`}
    >
      <View style={s.between}>
        <Text style={[textStyle.detail, s.grow, { color: c.ink }]}>
          {title}
        </Text>
        {complete && <Check size={17} color={c.accent} />}
        <Text style={[textStyle.label, { color: c.accent }]}>
          {complete ? value : `${value} of ${target}`}
        </Text>
      </View>
      <View style={[s.track, { backgroundColor: c.line }]}>
        <View
          style={[
            s.track,
            {
              width: `${Math.min(1, value / target) * 100}%`,
              backgroundColor: c.accent,
            },
          ]}
        />
      </View>
    </View>
  );
}

// Only logged prayers contribute. An unmarked day is not a missed day.
const Week = memo(function PrayerWeek({ today }: { today: string }) {
  const c = useHomeTheme();
  const log = usePrayerTrackerStore(st => st.byDay);
  const days = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const date = dayjs(today).subtract(6 - i, 'day');
        const key = date.format('YYYY-MM-DD');
        const { prayed } = countTodayProgress(log[key]);
        return {
          key,
          label: date.format('ddd'),
          full: date.format('dddd, D MMMM'),
          prayed,
        };
      }),
    [today, log],
  );
  const total = days.reduce((n, day) => n + day.prayed, 0);
  return (
    <View style={[s.week, { borderColor: c.line }]}>
      <View style={s.between}>
        <Text
          accessibilityRole="header"
          style={[textStyle.section, { color: c.ink }]}
        >
          Last 7 days
        </Text>
        <Text style={[textStyle.label, { color: c.accent }]}>
          {total} {total === 1 ? 'prayer' : 'prayers'} logged
        </Text>
      </View>
      <View style={s.chart}>
        {days.map((day, i) => (
          <View
            key={day.key}
            style={s.column}
            accessible
            accessibilityLabel={`${day.full}, ${day.prayed} of ${PRAYERS_PER_DAY} prayers logged`}
          >
            {Array.from({ length: PRAYERS_PER_DAY }, (_, n) => (
              <View
                key={n}
                style={[
                  s.mark,
                  {
                    backgroundColor:
                      n >= PRAYERS_PER_DAY - day.prayed ? c.accent : c.line,
                  },
                ]}
              />
            ))}
            <Text
              style={[
                textStyle.label,
                s.weekday,
                { color: i === 6 ? c.accent : c.muted },
              ]}
              maxFontSizeMultiplier={1.25}
            >
              {day.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
});

export function ProfileScreen() {
  const { solar } = useThemePalette();
  const nav = useNavigation<ProfileNav>();
  const tabs = nav.getParent<NavigationProp<MainTabParamList>>();
  const { top, left, right } = useSafeAreaInsets();
  const c = useHomeTheme();
  const { width, fontScale } = useWindowDimensions();
  const reduced = useReducedMotion();
  const scroll = useSharedValue(0);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const toTop = useCallback(
    () => list.current?.scrollTo({ y: 0, animated: !reduced }),
    [reduced],
  );
  const target = useMemo(() => ({ current: { scrollToTop: toTop } }), [toTop]);
  useScrollToTop(target);
  const onScroll = useAnimatedScrollHandler(e => {
    if (!reduced) scroll.value = Math.min(180, e.contentOffset.y);
  });
  const uid = useAuthStore(st => st.firebaseUser?.uid);
  const name = useProfileStore(st => st.displayName.trim() || 'Guest');
  const photo = useProfileStore(st => st.photoURL);
  const tagline = useProfileStore(st => st.tagline);
  const cycles = useTasbeehStore(st => st.cycles);
  const log = usePrayerTrackerStore(st => st.byDay);
  const bookmarks = useQuranProgressStore(st => st.bookmarks);
  const recents = useQuranProgressStore(st => st.recentSurahs);
  const today = useLocalDay().split('-').reverse().join('-');
  const streak = useMemo(() => computeStreak(log, today), [log, today]);
  const best = useMemo(() => longestFajrStreak(log), [log]);
  const unique = useMemo(
    () => new Set(recents.map(r => r.surahNumber)).size,
    [recents],
  );
  useFocusEffect(
    useCallback(() => {
      const idle = requestIdleCallback(
        () => {
          ensureOfflineQuranIndex();
          if (uid) {
            pullAndMergePrayer(uid);
            pullAndMergeTasbeeh(uid);
          }
        },
        { timeout: 1200 },
      );
      return () => cancelIdleCallback(idle);
    }, [uid]),
  );
  const showPrayers = () =>
    tabs?.navigate('ToolsTab', { screen: 'PrayerTracker', initial: false });
  const narrow = width / fontScale < 325;
  const size = narrow ? 82 : Math.min(172, Math.round(width * 0.38));
  const nameSize = narrow
    ? 27
    : Math.min(
        31,
        Math.max(
          21,
          Math.floor(
            (width - size - 40) /
              (Math.max(
                ...name.split(/\s+/).map(word => Array.from(word).length),
              ) *
                0.62 *
                fontScale),
          ),
        ),
      );
  return (
    <View
      style={[
        s.root,
        { paddingLeft: left, paddingRight: right, backgroundColor: c.paper },
      ]}
    >
      <FocusedStatusBar barStyle="light-content" />
      <View
        style={[
          hero.top,
          solar && { backgroundColor: solar.sky },
          { paddingTop: top + 4 },
        ]}
      >
        <View style={hero.topRow}>
          <TabTitle name="Profile" scroll={scroll} toTop={toTop} />
        </View>
      </View>
      <Animated.ScrollView
        ref={list}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        <View style={[hero.sky, solar?.header]}>
          <View style={[s.identity, narrow && s.stack]}>
            <View style={narrow ? undefined : s.grow}>
              <HeroCopy scroll={scroll}>
                <View style={hero.eyebrow}>
                  <MoonStar size={16} color={sky.accent} />
                  <Text style={hero.kicker}>
                    {uid ? 'Signed in' : 'As-salamu alaykum'}
                  </Text>
                </View>
                <Text
                  style={[
                    hero.name,
                    s.name,
                    {
                      fontSize: nameSize,
                      lineHeight: Math.ceil(nameSize * 1.28),
                    },
                  ]}
                  maxFontSizeMultiplier={1.3}
                >
                  {name}
                </Text>
                {!!tagline && <Text style={hero.verse}>{tagline}</Text>}
              </HeroCopy>
            </View>
            <ProfilePortrait
              name={name}
              photo={photo}
              size={size}
              scroll={scroll}
            />
          </View>
          <View style={[s.totals, narrow && s.stackedStats]}>
            <Stat value={streak} label="Day streak" open={showPrayers} />
            <View style={narrow ? s.horizontal : s.divider} />
            <Stat
              value={bookmarks.length}
              label="Bookmarks"
              open={() =>
                tabs?.navigate('QuranTab', {
                  screen: 'QuranHome',
                  pop: true,
                  params: { openBookmarks: true },
                })
              }
            />
            <View style={narrow ? s.horizontal : s.divider} />
            <Stat
              value={cycles}
              label="Tasbeeh cycles"
              open={() =>
                tabs?.navigate('ToolsTab', {
                  screen: 'Tasbeeh',
                  initial: false,
                })
              }
            />
          </View>
        </View>
        <View style={s.sheet}>
          <View style={s.corners} />
          <Animated.View
            style={[
              hero.paper,
              solar?.fadePaper && !reduced && motion.paper,
              { backgroundColor: c.paper },
            ]}
          >
            <View style={s.content}>
              <Week today={today} />
              <View style={[s.goals, { borderColor: c.line }]}>
                <Text style={[textStyle.section, { color: c.ink }]}>
                  Personal goals
                </Text>
                <Goal
                  title="Best Fajr streak in days"
                  value={best}
                  target={30}
                />
                <Goal
                  title="Surahs opened recently"
                  value={unique}
                  target={5}
                />
              </View>
              <AppearanceSettings />
              <QuranSettings />
              <OfflineRow />
              <PrayerSettings />
              <AccountSettings />
            </View>
          </Animated.View>
        </View>
      </Animated.ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  grow: { flex: 1 },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 20,
    paddingRight: 12,
    gap: 6,
    maxWidth: 660,
    width: '100%',
    alignSelf: 'center',
    paddingTop: 4,
    paddingBottom: 12,
  },
  stack: { flexDirection: 'column-reverse', alignItems: 'flex-start' },
  name: { flexShrink: 1 },
  totals: {
    flexDirection: 'row',
    alignItems: 'stretch',
    maxWidth: 620,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 8,
    paddingBottom: 20,
  },
  stackedStats: {
    flexDirection: 'column',
    alignItems: 'stretch',
    paddingHorizontal: 20,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
    minHeight: 56,
    gap: 4,
  },
  value: {
    ...getFontConfig(fontFamilies.headline, '800'),
    fontSize: 24,
    includeFontPadding: false,
    color: sky.ink,
    fontVariant: ['tabular-nums'],
  },
  statLabel: {
    ...getFontConfig(fontFamilies.body, '600'),
    fontSize: 13,
    includeFontPadding: false,
    color: sky.muted,
    textAlign: 'center',
    flexShrink: 1,
  },
  divider: {
    alignSelf: 'center',
    width: 1,
    height: 36,
    backgroundColor: sky.line,
  },
  horizontal: { height: 1, backgroundColor: sky.line },
  sheet: { marginTop: -1 },
  corners: {
    position: 'absolute',
    top: 0,
    right: 0,
    left: 0,
    height: 28,
    backgroundColor: sky.paper,
  },
  content: {
    width: '100%',
    alignSelf: 'center',
    maxWidth: 620,
    paddingBottom: 28,
  },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  week: {
    paddingTop: 18,
    paddingBottom: 16,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  chart: { flexDirection: 'row', gap: 10 },
  column: { flex: 1, alignItems: 'center', gap: 3 },
  mark: { height: 6, width: '100%', maxWidth: 42, borderRadius: 3 },
  weekday: { fontSize: 11, marginTop: 4, textAlign: 'center' },
  goals: {
    paddingVertical: 17,
    gap: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  goal: { gap: 9 },
  track: { height: 5, borderRadius: 3 },
});

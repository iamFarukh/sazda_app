import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronRight,
  RotateCcw,
} from 'lucide-react-native';
import Animated, {
  Easing,
  ZoomIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { MonthCalendarModal } from '../../components/molecules/MonthCalendarModal/MonthCalendarModal';
import { prayers } from '../../components/molecules/prayerIcons';
import { FocusedStatusBar } from '../../components/atoms/FocusedStatusBar';
import { AppAlert } from '../../components/organisms/AppAlert/AppAlert';
import { usePrayerTimesHome } from '../../hooks/usePrayerTimesHome';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { ToolsStackParamList } from '../../navigation/types';
import {
  usePrayerTrackerStore,
  type FiveDailyPrayer,
  type PrayerMark,
} from '../../store/prayerTrackerStore';
import { useAuthStore } from '../../store/authStore';
import {
  pullAndMergePrayer,
  setPrayerSyncUser,
} from '../../services/firebase/prayerTrackerCloudSync';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import { motion } from '../../theme/motion';
import { dayjs } from '../../utils/dayjs';
import { prayerDisplayLabel } from '../../utils/prayerDisplayLabel';
import { formatHhmmTo12h } from '../../utils/prayerTimesDisplay';
import { parseTimeOnLocalDay } from '../../utils/prayerSchedule';
import { getNextSalahFromTodayTimings } from '../../utils/prayerNextFromTimings';
import { lastNDayKeys } from '../../utils/prayerTrackerStats';
import { hapticLight, hapticSuccess } from '../../utils/appHaptics';
import { sanctuary as sky, useHomeTheme } from '../home/homeTheme';
import { TrackerHistory, TrackerProgress } from './TrackerProgress';

const iso = 'YYYY-MM-DD';
const ink = '#082432';
const pressed = { opacity: 0.68 };
const weekDays = 7;

const Week = memo(function DateStrip({
  today,
  selected,
  select,
  width,
  large,
}: {
  today: string;
  selected: string;
  select: (key: string) => void;
  width: number;
  large: boolean;
}) {
  const earliest = dayjs(today).subtract(400, 'day').format(iso);
  const offset = Math.floor(
    dayjs(today).diff(dayjs(selected), 'day') / weekDays,
  );
  const dates = useMemo(() => {
    const end = dayjs(today)
      .subtract(offset * weekDays, 'day')
      .format(iso);
    return lastNDayKeys(end, weekDays)
      .reverse()
      .map(key => ({
        key,
        label: dayjs(key).format('ddd'),
        number: dayjs(key).date(),
        name: dayjs(key).format('dddd, D MMMM YYYY'),
      }));
  }, [today, offset]);
  const target = dates.findIndex(d => d.key === selected);
  const index = useSharedValue(target);
  const reduced = useReducedMotion();
  useEffect(() => {
    index.value = reduced
      ? target
      : withTiming(target, {
          duration: 220,
          easing: Easing.bezier(...motion.soft),
        });
  }, [target, index, reduced]);
  const step = width / weekDays;
  const indicator = useAnimatedStyle(() => ({
    transform: [{ translateX: index.value * step }],
  }));
  return (
    <View style={s.week}>
      <Animated.View
        pointerEvents="none"
        style={[s.indicator, { width: step - 4 }, indicator]}
      />
      {dates.map(({ key, label, number, name }) => {
        const active = key === selected;
        const disabled = key < earliest;
        return (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={name + (key === today ? ', today' : '')}
            accessibilityState={{ selected: active, disabled }}
            disabled={disabled}
            onPress={() => select(key)}
            style={({ pressed: down }) => [
              s.day,
              down && pressed,
              disabled && s.disabled,
            ]}
          >
            <Text
              maxFontSizeMultiplier={1.35}
              style={[s.weekday, { color: active ? sky.accent : sky.muted }]}
            >
              {large ? label[0] : label}
            </Text>
            <Text
              maxFontSizeMultiplier={1.35}
              style={[s.number, { color: active ? sky.accent : sky.ink }]}
            >
              {number}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
});

type RowProps = {
  item: (typeof prayers)[number];
  status?: PrayerMark;
  active: boolean;
  time?: string;
  upcoming: boolean;
  onMark: (name: FiveDailyPrayer, mark: PrayerMark) => void;
  stack: boolean;
};
const PrayerRow = memo(function DailyRow({
  item,
  status,
  active,
  time,
  upcoming,
  onMark,
  stack,
}: RowProps) {
  const [name, Icon] = item;
  const label = prayerDisplayLabel(name);
  const c = useHomeTheme();
  const prayed = status === 'prayed';
  const missed = status === 'missed';
  const reduced = useReducedMotion();
  const sub = time ?? (prayed ? 'Prayed' : missed ? 'Missed' : 'Unmarked');
  return (
    <View style={[s.row, { borderBottomColor: c.line }, stack && s.stack]}>
      <View style={s.identity}>
        <View style={[s.icon, { backgroundColor: active ? c.ivory : c.soft }]}>
          <Icon
            size={21}
            color={active ? c.gold : c.accent}
            strokeWidth={1.9}
          />
        </View>
        <View style={s.names}>
          <Text style={[s.name, { color: c.ink }]}>{label}</Text>
          <Text style={[s.sub, { color: active ? c.gold : c.muted }]}>
            {sub}
            {active ? ' · Now' : ''}
          </Text>
        </View>
      </View>
      {upcoming && !status ? (
        <Text style={[s.later, { color: c.muted }]}>Upcoming</Text>
      ) : (
        <View style={s.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: missed }}
            accessibilityLabel={
              (missed ? 'Undo missed ' : 'Mark as missed, ') + label
            }
            disabled={upcoming && !missed}
            onPress={() => onMark(name, 'missed')}
            style={({ pressed: down }) => [
              s.action,
              upcoming && !missed && s.disabled,
              down && pressed,
            ]}
          >
            <View style={[s.pill, missed && { backgroundColor: c.ivory }]}>
              <Text
                style={[s.actionText, { color: missed ? c.gold : c.muted }]}
              >
                Missed
              </Text>
            </View>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: prayed }}
            accessibilityLabel={
              (prayed ? 'Undo prayed ' : 'Mark as prayed, ') + label
            }
            disabled={upcoming && !prayed}
            onPress={() => onMark(name, 'prayed')}
            style={({ pressed: down }) => [
              s.action,
              upcoming && !prayed && s.disabled,
              down && pressed,
            ]}
          >
            <View
              style={[s.pill, { backgroundColor: prayed ? c.accent : c.soft }]}
            >
              {prayed ? (
                <Animated.View
                  entering={reduced ? undefined : ZoomIn.duration(185)}
                >
                  <Check size={16} strokeWidth={2.8} color={c.paper} />
                </Animated.View>
              ) : (
                <View style={[s.emptyMark, { borderColor: c.accent }]} />
              )}
              <Text
                style={[s.actionText, { color: prayed ? c.paper : c.accent }]}
              >
                Prayed
              </Text>
            </View>
          </Pressable>
        </View>
      )}
    </View>
  );
});

export function PrayerTrackerScreen() {
  const nav = useNavigation<NativeStackNavigationProp<ToolsStackParamList>>();
  const c = useHomeTheme();
  const { width, fontScale } = useWindowDimensions();
  const { top, left, right } = useSafeAreaInsets();
  const gutter = Math.max(18, left, right);
  const bodyWidth = Math.min(620, width - 2 * gutter);
  const stack = bodyWidth / fontScale < 304;
  const { clockTime, todayTimings, tomorrowTimings, hero, nowBeforeFajr } =
    usePrayerTimesHome();
  const today = dayjs(clockTime).format(iso);
  const yesterday = dayjs(clockTime).subtract(1, 'day').format(iso);
  const earliest = dayjs(clockTime).subtract(400, 'day').format(iso);
  // Null follows the local clock. A deliberate history selection remains
  // pinned to that date on resume or across midnight.
  const [history, setHistory] = useState<string | null>(null);
  const selected =
    history && history < today && history >= earliest ? history : today;
  const live = selected === today;
  const log = usePrayerTrackerStore(st => st.byDay[selected]);
  const [calendar, setCalendar] = useState(false);
  const select = useCallback(
    (key: string) => {
      setHistory(key === today ? null : key);
    },
    [today],
  );
  const [ready, setReady] = useState(false);
  // Keep history and network reconciliation out of the native push. Some
  // direct entries (e.g. restored stacks) do not emit transitionEnd.
  useEffect(() => {
    const fallback = setTimeout(() => setReady(true), 500);
    const unsubscribe = nav.addListener('transitionEnd', ({ data }) => {
      if (!data.closing) {
        clearTimeout(fallback);
        setReady(true);
      }
    });
    return () => {
      clearTimeout(fallback);
      unsubscribe();
    };
  }, [nav]);
  const uid = useAuthStore(st => st.firebaseUser?.uid ?? null);
  useFocusEffect(
    useCallback(() => {
      setPrayerSyncUser(uid);
      if (!uid || !ready) return;
      const task = requestIdleCallback(
        () => {
          pullAndMergePrayer(uid);
        },
        { timeout: 1000 },
      );
      return () => cancelIdleCallback(task);
    }, [ready, uid]),
  );

  const rows = useMemo(
    () =>
      prayers.map(item => ({
        item,
        time: todayTimings ? formatHhmmTo12h(todayTimings[item[0]]) : undefined,
        start: todayTimings
          ? parseTimeOnLocalDay(
              todayTimings[item[0]],
              dayjs(today).toDate(),
            ).getTime()
          : 0,
      })),
    [today, todayTimings],
  );
  const next = useMemo(
    () =>
      todayTimings
        ? getNextSalahFromTodayTimings(
            new Date(clockTime),
            todayTimings,
            tomorrowTimings,
          )
        : null,
    [clockTime, todayTimings, tomorrowTimings],
  );
  const nextLabel = next
    ? prayerDisplayLabel(next.name) +
      (dayjs(next.at).format(iso) !== today ? ' tomorrow' : '') +
      ' · ' +
      next.label12h
    : null;
  const mark = useCallback(
    (prayer: FiveDailyPrayer, value: PrayerMark) => {
      const state = usePrayerTrackerStore.getState();
      const previous = state.byDay[selected]?.[prayer];
      // Never apply a tap from an old view to a different day or a newly
      // merged entry. The next render will show the current state.
      if (dayjs().format(iso) !== today || previous !== log?.[prayer]) return;
      const action = previous === value ? 'clear' : value;
      if (
        action !== 'clear' &&
        selected === today &&
        todayTimings &&
        parseTimeOnLocalDay(todayTimings[prayer], new Date()).getTime() >
          Date.now()
      )
        return;
      state.markPrayer(selected, prayer, action);
      if (action === 'prayed') hapticSuccess();
      else hapticLight();
    },
    [log, selected, today, todayTimings],
  );
  function reset() {
    AppAlert.show(
      'Reset ' + dayjs(selected).format('D MMM YYYY') + '?',
      'This clears the prayer marks for this day only.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: () => usePrayerTrackerStore.getState().resetDay(selected),
        },
      ],
      { variant: 'confirmation' },
    );
  }
  return (
    <View style={[s.root, { backgroundColor: c.paper }]}>
      <FocusedStatusBar barStyle="light-content" />
      <View
        style={[
          s.header,
          { paddingTop: top + 3, paddingHorizontal: gutter - 7 },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => nav.goBack()}
          style={({ pressed: down }) => [s.hit, down && pressed]}
        >
          <ArrowLeft size={23} color={sky.ink} />
        </Pressable>
        <Text accessibilityRole="header" style={s.title}>
          Prayer tracker
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open calendar"
          onPress={() => setCalendar(true)}
          style={({ pressed: down }) => [s.hit, down && pressed]}
        >
          <CalendarDays size={23} color={sky.accent} />
        </Pressable>
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.scroll}
      >
        <View style={s.sky}>
          <View style={{ width: bodyWidth }}>
            <TrackerProgress
              selected={selected}
              today={today}
              log={log}
              width={bodyWidth}
              fontScale={fontScale}
            />
            <Week
              today={today}
              selected={selected}
              select={select}
              width={bodyWidth}
              large={bodyWidth / fontScale < 306}
            />
          </View>
        </View>
        <View style={s.join}>
          <View style={[s.round, { backgroundColor: c.paper }]} />
        </View>
        <View style={[s.body, { width: bodyWidth }]}>
          <View style={s.section}>
            <Text
              accessibilityRole="header"
              style={[s.heading, { color: c.ink }]}
            >
              {live ? 'Today’s prayers' : dayjs(selected).format('ddd, D MMM')}
            </Text>
            {live ? (
              nextLabel && (
                <Text style={[s.next, { color: c.gold }]}>
                  Next · {nextLabel}
                </Text>
              )
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back to today"
                onPress={() => select(today)}
                style={s.link}
              >
                <Text style={[s.linkText, { color: c.accent }]}>
                  Back to today
                </Text>
                <ChevronRight size={16} color={c.accent} />
              </Pressable>
            )}
          </View>
          {live && nowBeforeFajr && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Review last night’s Isha"
              onPress={() => select(yesterday)}
              style={s.link}
            >
              <Text style={[s.linkText, { color: c.accent }]}>
                Review last night’s Isha
              </Text>
              <ChevronRight size={16} color={c.accent} />
            </Pressable>
          )}
          {live && !todayTimings && (
            <Text style={[s.note, { color: c.muted }]}>
              You can still log prayers. Set your location on Home to see prayer
              times.
            </Text>
          )}
          {rows.map(({ item, time, start }) => (
            <PrayerRow
              key={item[0]}
              item={item}
              status={log?.[item[0]]}
              active={live && hero?.currentSalahRow === item[0]}
              time={live ? time : undefined}
              upcoming={live && start > clockTime}
              stack={stack}
              onMark={mark}
            />
          ))}
          <View style={s.footer}>
            <Text style={[s.note, { color: c.muted }]}>
              {log
                ? 'Tap a selected mark to undo.'
                : 'Choose Prayed or Missed to log.'}
            </Text>
            {!!log && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Reset day"
                onPress={reset}
                style={({ pressed: down }) => [s.link, down && pressed]}
              >
                <RotateCcw size={15} color={c.accent} />
                <Text style={[s.linkText, { color: c.accent }]}>Reset day</Text>
              </Pressable>
            )}
          </View>
          {ready && <TrackerHistory today={today} />}
        </View>
      </ScrollView>
      {calendar && (
        <MonthCalendarModal
          visible
          onClose={() => setCalendar(false)}
          minKey={earliest}
          maxKey={today}
          selectedKey={selected}
          onSelectDate={select}
        />
      )}
    </View>
  );
}

const body = getFontConfig(fontFamilies.body, '600');
const bold = getFontConfig(fontFamilies.body, '700');
const title = getFontConfig(fontFamilies.headline, '800');
const s = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingBottom: 32 },
  header: {
    backgroundColor: ink,
    paddingBottom: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  hit: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...title,
    color: sky.ink,
    fontSize: 22,
    flexShrink: 1,
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  sky: { backgroundColor: ink, alignItems: 'center', paddingBottom: 17 },
  week: { flexDirection: 'row', marginTop: 6 },
  indicator: {
    position: 'absolute',
    left: 2,
    top: 0,
    bottom: 0,
    borderRadius: 24,
    backgroundColor: '#3A433D',
    borderColor: sky.accent,
    borderWidth: 1.3,
  },
  day: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 61,
    paddingVertical: 6,
    gap: 3,
  },
  weekday: { ...body, fontSize: 12 },
  number: { ...title, fontSize: 17, fontVariant: ['tabular-nums'] },
  disabled: { opacity: 0.35 },
  join: { backgroundColor: ink },
  round: { height: 14, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  body: { alignSelf: 'center' },
  section: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    columnGap: 8,
  },
  heading: { ...title, fontSize: 20, letterSpacing: -0.5 },
  next: { ...body, fontSize: 12 },
  row: {
    minHeight: 70,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 6,
    paddingVertical: 9,
    justifyContent: 'space-between',
  },
  stack: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 4,
    paddingVertical: 12,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flexShrink: 1,
  },
  icon: {
    width: 39,
    height: 39,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  names: { flexShrink: 1, gap: 2 },
  name: { ...title, fontSize: 16 },
  sub: { ...body, fontSize: 12.5, fontVariant: ['tabular-nums'] },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
  },
  action: { minHeight: 46, justifyContent: 'center' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minHeight: 38,
    borderRadius: 22,
    paddingHorizontal: 11,
  },
  emptyMark: { width: 16, height: 16, borderWidth: 1.6, borderRadius: 8 },
  actionText: { ...bold, fontSize: 13 },
  later: { ...body, fontSize: 13, paddingHorizontal: 10 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 68,
    gap: 10,
    paddingVertical: 6,
  },
  link: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5 },
  linkText: { ...bold, fontSize: 13 },
  note: { ...body, flexShrink: 1, fontSize: 13, lineHeight: 20 },
});

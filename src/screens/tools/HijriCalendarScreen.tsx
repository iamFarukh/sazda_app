import {
  memo,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { FocusedStatusBar } from '../../components/atoms/FocusedStatusBar';
import { MotionPressable } from '../../components/atoms/MotionPressable';
import { hero } from '../../components/organisms/TabHero';
import { fetchMonthEvents } from '../../services/hijriCalendarApi';
import { useHijriStore } from '../../store/hijriStore';
import { useAfterFirstFrame } from '../../hooks/useAfterFirstFrame';
import { useLocalDay } from '../../hooks/useLocalDay';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import { hapticLight } from '../../utils/appHaptics';
import {
  arabicDigits,
  calendarMonth,
  hijriForDay,
  isWhiteDay,
  moonAge,
  moonCycle,
  moonPhaseName,
  HIJRI_MONTHS,
  monthLength,
  monthEvents,
  whiteDayReminder,
  upcomingEvents,
  type CalendarMonth,
  type HijriDate,
  type HijriOffset,
  type MonthEvents,
  type UpcomingEvent,
} from '../../utils/hijriCalendar';
import { sanctuary as sky, useHomeTheme } from '../home/homeTheme';
import { LunarMoon } from './LunarMoon';

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const cycleFor = (key: string) => moonCycle(moonAge(key));
const enter = Easing.bezier(0.23, 1, 0.32, 1);
const morph = Easing.bezier(0.65, 0, 0.35, 1);
const settle = { duration: 380, dampingRatio: 0.9 };
const sameDay = (a: HijriDate, b: HijriDate | null) =>
  !!b && a.year === b.year && a.month === b.month && a.day === b.day;
const monthOf = (d: { year: number; month: number }) =>
  d.year * 12 + d.month - 1;
// The Umm al-Qura tables cover Muharram 1343 to Dhul Hijjah 1500.
const FIRST = 1343 * 12;
const LAST = 1500 * 12 + 11;
const glide = { duration: 460, dampingRatio: 1 };

const stars = [
  [0.08, 0.12, 2.2, 0.7],
  [0.18, 0.42, 1.6, 0.45],
  [0.12, 0.7, 2, 0.55],
  [0.27, 0.2, 1.4, 0.4],
  [0.33, 0.58, 1.8, 0.35],
  [0.7, 0.16, 1.8, 0.6],
  [0.8, 0.38, 2.4, 0.7],
  [0.9, 0.1, 1.4, 0.45],
  [0.86, 0.64, 1.8, 0.5],
  [0.66, 0.52, 1.4, 0.35],
  [0.95, 0.46, 1.6, 0.4],
  [0.04, 0.48, 1.4, 0.4],
];

const offsets: [HijriOffset, string, string][] = [
  [1, 'Day earlier', 'Months start a day earlier'],
  [0, 'Umm al-Qura', 'Months start with Umm al-Qura'],
  [-1, 'Day later', 'Months start a day later'],
];

export function HijriCalendarScreen() {
  const nav = useNavigation();
  const c = useHomeTheme();
  const { top, left, right } = useSafeAreaInsets();
  const todayKey = useLocalDay();
  const offset = useHijriStore(state => state.offset);
  const setOffset = useHijriStore(state => state.setOffset);
  const today = useMemo(
    () => hijriForDay(todayKey, offset),
    [todayKey, offset],
  );
  // A null selection follows midnight. An explicitly browsed date stays put.
  const [selection, select] = useState<HijriDate | null>(null);
  const selected = selection ?? today;
  const scroll = useAnimatedRef<Animated.ScrollView>();
  const reduced = useReducedMotion();
  const toTop = useCallback(() => {
    scroll.current?.scrollTo({ y: 0, animated: !reduced });
  }, [scroll, reduced]);
  const choose = useCallback(
    (next: HijriDate) => select(sameDay(next, today) ? null : next),
    [today],
  );
  return (
    <View
      style={[
        hero.top,
        s.fill,
        { paddingTop: top + 4, paddingLeft: left, paddingRight: right },
      ]}
    >
      <FocusedStatusBar barStyle="light-content" />
      <View style={[s.bar, s.width]}>
        <MotionPressable
          style={s.back}
          accessibilityLabel="Go back"
          onPress={() => nav.goBack()}
        >
          <ArrowLeft size={22} color={sky.ink} />
        </MotionPressable>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={1.25}
          style={s.title}
        >
          Hijri calendar
        </Text>
        <MotionPressable
          style={s.today}
          accessibilityLabel="Go to today"
          disabled={!today}
          onPress={() => {
            select(null);
            toTop();
          }}
        >
          <Text maxFontSizeMultiplier={1.3} style={s.todayText}>
            Today
          </Text>
        </MotionPressable>
      </View>
      {selected ? (
        <Calendar
          scroll={scroll}
          selected={selected}
          todayKey={todayKey}
          offset={offset}
          choose={choose}
          toTop={toTop}
          setOffset={next => {
            if (next !== offset) {
              setOffset(next);
              select(null);
            }
          }}
        />
      ) : (
        <View style={[s.fill, s.unavailable, { backgroundColor: c.paper }]}>
          <Text style={[s.body, { color: c.ink }]}>
            This calendar covers 1343 to 1500 AH. Check your device date.
          </Text>
        </View>
      )}
    </View>
  );
}

function Calendar({
  scroll,
  selected,
  todayKey,
  offset,
  choose,
  toTop,
  setOffset,
}: {
  scroll: ReturnType<typeof useAnimatedRef<Animated.ScrollView>>;
  selected: HijriDate;
  todayKey: string;
  offset: HijriOffset;
  choose: (date: HijriDate) => void;
  toTop: () => void;
  setOffset: (offset: HijriOffset) => void;
}) {
  const ready = useAfterFirstFrame();
  const { year, month } = selected;
  const c = useHomeTheme();
  const reduced = useReducedMotion();
  const { width, fontScale } = useWindowDimensions();
  const { left, right } = useSafeAreaInsets();
  const page = Math.min(width - left - right - 16, 660);
  // Share a single model across the date header, the month title and
  // grid. Keep the adjacent pages warm when reversing a swipe.
  const getMonth = useMemo(() => {
    const pages = new Map<number, CalendarMonth>();
    return (index: number) => {
      const hit = pages.get(index);
      if (hit) return hit;
      const model = calendarMonth(
        Math.floor(index / 12),
        (index % 12) + 1,
        offset,
      );
      if (pages.size >= 5) pages.delete(pages.keys().next().value!);
      pages.set(index, model);
      return model;
    };
  }, [offset]);
  const calendar = getMonth(monthOf(selected));
  const day = Math.min(selected.day, calendar.days.length);
  const date = calendar.days[day - 1];
  const { data, isFetching, isError, isPaused, refetch } = useQuery({
    queryKey: ['hijri', 'events', year, month],
    queryFn: ({ signal }) => fetchMonthEvents(year, month, signal),
    staleTime: 6 * 60 * 60 * 1000,
    retry: false,
  });
  const events = useMemo(() => monthEvents(month, data), [data, month]);
  const upcoming = useMemo(
    () => upcomingEvents(todayKey, offset, 3),
    [todayKey, offset],
  );
  const [refreshing, setRefreshing] = useState(false);

  // Opening the calendar plays the month so far: the moon waxes from the
  // first night of the month to the chosen day, then that day settles.
  const initialCycle = useMemo(
    () => cycleFor(calendar.days[0].key) - 0.03,
    [calendar],
  );
  const cycle = useSharedValue(initialCycle);
  const shown = useSharedValue(reduced ? 1 : 0);
  const sheet = useSharedValue(reduced ? 1 : 0);
  const land = useSharedValue(1);
  const swap = useSharedValue(1);
  const intro = useRef(true);
  useLayoutEffect(() => {
    const target = cycleFor(date.key);
    if (intro.current) {
      intro.current = false;
      const from = cycle.value;
      const to = from + ((((target - from) % 1) + 1) % 1);
      if (reduced) {
        cycle.value = to;
        return;
      }
      const duration = Math.min(1150, 560 + 1100 * (to - from));
      cycle.value = withDelay(180, withTiming(to, { duration, easing: morph }));
      shown.value = withTiming(1, { duration: 310, easing: enter });
      sheet.value = withTiming(1, { duration: 310, easing: enter });
      return;
    }
    const from = cycle.value;
    const to = target + Math.round(from - target);
    const change = Math.abs(to - from);
    if (reduced) {
      cycle.value = to;
      return;
    }
    cycle.value =
      change < 0.025 ? to : withTiming(to, { duration: 340, easing: morph });
    swap.value = 0;
    swap.value = withTiming(1, { duration: 240, easing: enter });
    land.value = 0.72;
    land.value = withSpring(1, { duration: 360, dampingRatio: 0.6 });
  }, [date.key, cycle, shown, sheet, land, swap, reduced]);

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(e => {
    scrollY.value = e.contentOffset.y;
  });

  // Months sit side by side on one track, with both neighbours already
  // rendered. The finger moves the track, release glides it to a month that
  // is on screen, and the trailing panel is reused for the far neighbour.
  const current = monthOf(selected);
  const [anchor] = useState(current);
  const rel = current - anchor;
  const position = useSharedValue(rel);
  const target = useSharedValue(rel);
  const start = useSharedValue(0);
  const fade = useSharedValue(1);
  const pageWidth = page;
  const lo = FIRST - anchor;
  const hi = LAST - anchor;
  const canPrev = current > FIRST;
  const canNext = current < LAST;
  // Repeated taps can land before the next render.
  const latest = useRef(selected);
  latest.current = selected;
  const goTo = useCallback(
    (next: HijriDate) => {
      latest.current = next;
      choose(next);
    },
    [choose],
  );
  const toMonth = useCallback(
    (index: number, swiped = false) => {
      const from = latest.current;
      if (index < FIRST || index > LAST || index === monthOf(from)) return;
      const next = { year: Math.floor(index / 12), month: (index % 12) + 1 };
      const length = monthLength(next.year, next.month);
      if (swiped) hapticLight();
      goTo({ ...next, day: Math.min(from.day, length) });
    },
    [goTo],
  );
  const move = useCallback(
    (step: -1 | 1) => toMonth(monthOf(latest.current) + step),
    [toMonth],
  );
  const settleOn = useCallback(
    (next: number) => toMonth(anchor + next, true),
    [anchor, toMonth],
  );
  useLayoutEffect(() => {
    if (target.value === rel) return;
    target.value = rel;
    if (reduced) {
      position.value = rel;
    } else if (Math.abs(rel - position.value) <= 1.05) {
      position.value = withSpring(rel, glide);
    } else {
      // A distant month has no rendered neighbour to travel through.
      cancelAnimation(position);
      position.value = rel;
      fade.value = 0;
      fade.value = withTiming(1, { duration: 240, easing: enter });
    }
  }, [rel, reduced, position, target, fade]);

  const pan = usePanGesture({
    enabled: ready,
    activeOffsetX: [-12, 12],
    failOffsetY: [-10, 10],
    onActivate: () => {
      'worklet';
      cancelAnimation(position);
      start.value = position.value;
    },
    onUpdate: e => {
      'worklet';
      let p = start.value - e.translationX / pageWidth;
      if (p < lo) p = lo - (lo - p) * 0.3;
      if (p > hi) p = hi + (p - hi) * 0.3;
      // Only the two adjacent panels are mounted. Overscrolling a quick
      // flick must not expose the empty area beyond them.
      position.value = Math.max(rel - 1, Math.min(rel + 1, p));
    },
    onDeactivate: e => {
      'worklet';
      const base = target.value;
      const velocity = Math.max(-4, Math.min(4, -e.velocityX / pageWidth));
      const travel = position.value + velocity * 0.18 - base;
      let next = base;
      if (!e.canceled && travel > 0.2) next = base + 1;
      if (!e.canceled && travel < -0.2) next = base - 1;
      next = Math.max(lo, Math.min(hi, next));
      target.value = next;
      position.value = reduced
        ? next
        : withSpring(next, {
            ...glide,
            velocity: e.canceled ? 0 : velocity,
            overshootClamping: true,
          });
      if (next !== base) scheduleOnRN(settleOn, next);
    },
  });
  // Keep three native panels in stable slots. Replacing a whole page of
  // press targets and text while the finger lifts stalls slower phones.
  const panels = (ready ? [current - 1, current, current + 1] : [current])
    .filter(index => index >= FIRST && index <= LAST)
    .sort((a, b) => (a % 3) - (b % 3));
  const pick = useCallback((next: HijriDate) => goTo(next), [goTo]);
  const largeText = page / fontScale < 307;
  const moonSize = Math.min(166, page * (largeText ? 0.28 : 0.36));
  const label = `${day} ${calendar.name}`;
  // Fit the widest day of the month, so 9 → 10 never resizes the heading.
  const nameSize = Math.min(
    34,
    (page - moonSize - 8) /
      ((calendar.name.length + 3) * 0.54 * Math.min(fontScale, 1.2)),
  );
  const note =
    events[day]?.join(' · ') ??
    (whiteDayReminder(month, day)
      ? 'Ayyam al-Bid · a sunnah fast'
      : date.friday
      ? 'Jumu’ah'
      : null);
  const phase = moonPhaseName(moonAge(date.key));

  const moonStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - scrollY.value / 360),
    transform: [
      { translateY: reduced ? 0 : Math.max(0, scrollY.value) * 0.35 },
    ],
  }));
  const starStyle = useAnimatedStyle(() => ({ opacity: shown.value }));
  const textStyle = useAnimatedStyle(() => ({
    opacity: shown.value * (0.68 + 0.32 * swap.value),
  }));
  const sheetStyle = useAnimatedStyle(() => ({
    opacity: 0.3 + 0.7 * sheet.value,
    transform: [{ translateY: (1 - sheet.value) * 10 }],
  }));
  const trackStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -position.value * pageWidth }],
  }));
  const fadeStyle = useAnimatedStyle(() => ({ opacity: fade.value }));
  const gridHeight = gridSize(fontScale);
  const [track, setTrack] = useState(0);
  const slot = offsets.findIndex(([value]) => value === offset);
  const thumb = useSharedValue(slot);
  useLayoutEffect(() => {
    thumb.value = reduced ? slot : withSpring(slot, settle);
  }, [slot, thumb, reduced]);
  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (thumb.value * track) / 3 }],
  }));

  const unavailable = isError || isPaused;
  return (
    <Animated.ScrollView
      ref={scroll}
      onScroll={onScroll}
      scrollEventThrottle={16}
      style={s.fill}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing && isFetching}
          tintColor={sky.accent}
          onRefresh={() => {
            setRefreshing(true);
            refetch().finally(() => setRefreshing(false));
          }}
        />
      }
    >
      <View style={hero.sky}>
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, starStyle]}
        >
          {stars.map(([x, y, size, opacity]) => (
            <View
              key={`${x}${y}`}
              style={[
                s.star,
                {
                  left: `${x * 100}%`,
                  top: `${y * 100}%`,
                  width: size,
                  height: size,
                  opacity,
                },
              ]}
            />
          ))}
        </Animated.View>
        <View style={[s.width, s.scene]}>
          <Animated.View
            style={[s.moon, { width: moonSize }, moonStyle]}
            pointerEvents="none"
            accessible={false}
            importantForAccessibility="no-hide-descendants"
          >
            <LunarMoon size={moonSize} cycle={cycle} />
          </Animated.View>
          <Animated.View
            style={[s.dayText, { paddingRight: moonSize - 7 }, textStyle]}
            accessible
            accessibilityLiveRegion="polite"
            accessibilityLabel={`${label} ${year} AH, ${date.weekday}, ${
              date.gregorian
            }, ${phase}${note ? `, ${note}` : ''}`}
          >
            <Text
              style={s.kicker}
              maxFontSizeMultiplier={1.15}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {largeText ? date.weekday.slice(0, 3) : date.weekday} · {phase}
            </Text>
            <Text
              style={[s.dayName, { fontSize: nameSize }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.2}
            >
              {label}
            </Text>
            <Text
              style={s.arabic}
              numberOfLines={1}
              maxFontSizeMultiplier={1.15}
            >
              {arabicDigits(day)} {calendar.arabic} {arabicDigits(year)} هـ
            </Text>
            <Text style={s.gregorian} maxFontSizeMultiplier={1.2}>
              {date.gregorian}
            </Text>
          </Animated.View>
        </View>
      </View>
      <View style={hero.seam}>
        <Animated.View
          style={[
            hero.paper,
            s.paper,
            { backgroundColor: c.paper },
            sheetStyle,
          ]}
        >
          <View style={s.width}>
            <GestureDetector gesture={pan}>
              <View>
                <View style={s.titles}>
                  <Animated.View style={[s.track, trackStyle, fadeStyle]}>
                    {panels.map(index => (
                      <MonthTitle
                        key={index % 3}
                        index={index}
                        calendar={getMonth(index)}
                        place={index - anchor}
                        width={pageWidth}
                        position={position}
                        current={index === current}
                      />
                    ))}
                  </Animated.View>
                  <View style={s.arrows}>
                    <MonthArrow step={-1} move={move} disabled={!canPrev} />
                    <MonthArrow step={1} move={move} disabled={!canNext} />
                  </View>
                </View>
                <View style={[s.week, { borderBottomColor: c.line }]}>
                  {weekdays.map(name => (
                    <Text
                      key={name}
                      maxFontSizeMultiplier={1.25}
                      style={[
                        s.weekName,
                        { color: name === 'Fri' ? c.gold : c.muted },
                      ]}
                    >
                      {name}
                    </Text>
                  ))}
                </View>
                <View style={[s.pager, { height: gridHeight }]}>
                  <Animated.View style={[s.track, trackStyle, fadeStyle]}>
                    {panels.map(index => (
                      <MonthPanel
                        key={index % 3}
                        index={index}
                        calendar={getMonth(index)}
                        place={index - anchor}
                        width={pageWidth}
                        todayKey={todayKey}
                        chosen={index === current ? day : 0}
                        land={land}
                        pick={pick}
                      />
                    ))}
                  </Animated.View>
                </View>
              </View>
            </GestureDetector>
            <View
              style={[
                s.noteSlot,
                {
                  backgroundColor: c.soft,
                  minHeight: 26 + 65 * Math.min(fontScale, 1.2),
                },
              ]}
            >
              <Text
                style={[s.noteDate, { color: c.accent }]}
                maxFontSizeMultiplier={1.25}
              >
                {day} {calendar.name} · {date.weekday.slice(0, 3)},{' '}
                {date.gregorian}
              </Text>
              <Text
                style={[s.noteText, { color: c.ink }]}
                maxFontSizeMultiplier={1.2}
                numberOfLines={2}
              >
                {note ?? phase}
              </Text>
            </View>
            <View style={s.legend}>
              <View style={[s.dot, s.legendDot, { backgroundColor: c.gold }]} />
              <Text style={[s.caption, { color: c.muted }]}>Observance</Text>
              <View style={[s.legendWhite, { backgroundColor: c.ivory }]} />
              <Text style={[s.caption, { color: c.muted }]}>
                White days, 13 to 15
              </Text>
            </View>

            {ready && (
              <>
                <Section title={`In ${calendar.name}`}>
                  <EventList
                    calendar={calendar}
                    events={events}
                    chosen={day}
                    choose={next => {
                      choose({ year, month, day: next });
                      toTop();
                    }}
                  />
                  {unavailable ? (
                    <MotionPressable
                      accessibilityLabel="Retry loading events"
                      onPress={() => refetch()}
                      style={s.retry}
                    >
                      <Text style={[s.body, { color: c.accent }]}>
                        Couldn’t update events. Tap to retry.
                      </Text>
                    </MotionPressable>
                  ) : !Object.keys(events).length ? (
                    <Text style={[s.body, s.empty, { color: c.muted }]}>
                      {isFetching
                        ? 'Checking for events…'
                        : 'No observances this month.'}
                    </Text>
                  ) : null}
                </Section>

                {upcoming.length > 0 && (
                  <Section title="Coming up">
                    {upcoming.map(item => (
                      <Upcoming
                        key={`${item.year}-${item.month}-${item.day}`}
                        item={item}
                        onPress={() => {
                          goTo(item);
                          toTop();
                        }}
                      />
                    ))}
                  </Section>
                )}

                <Section title="Moon sighting">
                  <Text style={[s.body, { color: c.muted }]}>
                    Match the start of the month to your local mosque. This also
                    updates Home and Tools.
                  </Text>
                  <View
                    style={[s.segments, { backgroundColor: c.soft }]}
                    accessibilityRole="radiogroup"
                    onLayout={e => setTrack(e.nativeEvent.layout.width - 8)}
                  >
                    {track > 0 && (
                      <Animated.View
                        style={[
                          s.thumb,
                          { width: track / 3, backgroundColor: c.surface },
                          thumbStyle,
                        ]}
                      />
                    )}
                    {offsets.map(([value, name, description]) => {
                      const on = value === offset;
                      return (
                        <MotionPressable
                          key={value}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: on }}
                          accessibilityLabel={description}
                          onPress={() => setOffset(value)}
                          style={s.segment}
                        >
                          <Text
                            maxFontSizeMultiplier={1.2}
                            style={[
                              s.segmentText,
                              { color: on ? c.accent : c.muted },
                            ]}
                          >
                            {name}
                          </Text>
                        </MotionPressable>
                      );
                    })}
                  </View>
                </Section>

                <Text style={[s.source, { color: c.muted }]}>
                  Umm al-Qura calendar{data ? ' · Events from Aladhan' : ''}
                  {'\n'}
                  Moon phases are approximate.
                </Text>
              </>
            )}
          </View>
        </Animated.View>
      </View>
    </Animated.ScrollView>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const c = useHomeTheme();
  return (
    <View style={[s.section, { borderTopColor: c.line }]}>
      <Text
        accessibilityRole="header"
        style={[s.sectionTitle, { color: c.ink }]}
      >
        {title}
      </Text>
      {children}
    </View>
  );
}

type PageProps = {
  index: number;
  calendar: CalendarMonth;
  place: number;
  width: number;
};

const MonthTitle = memo(function Title({
  index,
  calendar,
  place,
  width,
  position,
  current,
}: PageProps & { position: SharedValue<number>; current: boolean }) {
  const c = useHomeTheme();
  const year = Math.floor(index / 12);
  const { name, range } = calendar;
  // Titles fade as they leave so two names never read at once.
  const style = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(1, Math.abs(position.value - place) * 1.6),
  }));
  return (
    <Animated.View
      style={[s.page, s.monthTitle, { left: place * width, width }, style]}
      importantForAccessibility={current ? 'auto' : 'no-hide-descendants'}
      accessibilityElementsHidden={!current}
    >
      <Text
        style={[
          s.month,
          {
            color: c.ink,
            fontSize: Math.min(
              21,
              (width - 112) / ((name.length + 5) * 0.62 * 1.15),
            ),
          },
        ]}
        maxFontSizeMultiplier={1.15}
        numberOfLines={1}
      >
        {name} {year}
      </Text>
      <Text style={[s.range, { color: c.muted }]} maxFontSizeMultiplier={1.2}>
        {range}
      </Text>
    </Animated.View>
  );
});

// Neighbouring months fetch their events while they wait off screen.
const MonthPanel = memo(function Panel({
  index,
  calendar,
  place,
  width,
  todayKey,
  chosen,
  land,
  pick,
}: PageProps & {
  todayKey: string;
  chosen: number;
  land: SharedValue<number>;
  pick: (date: HijriDate) => void;
}) {
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  const { data } = useQuery({
    queryKey: ['hijri', 'events', year, month],
    queryFn: ({ signal }) => fetchMonthEvents(year, month, signal),
    staleTime: 6 * 60 * 60 * 1000,
    retry: false,
  });
  const events = useMemo(() => monthEvents(month, data), [data, month]);
  const choose = useCallback(
    (day: number) => pick({ year, month, day }),
    [pick, year, month],
  );
  const current = chosen > 0;
  return (
    <View
      renderToHardwareTextureAndroid
      testID={current ? 'current-month' : undefined}
      style={[s.page, { left: place * width, width }]}
      importantForAccessibility={current ? 'auto' : 'no-hide-descendants'}
      accessibilityElementsHidden={!current}
    >
      <MonthGrid
        calendar={calendar}
        year={year}
        events={events}
        todayKey={todayKey}
        chosen={chosen}
        land={land}
        choose={choose}
      />
    </View>
  );
});

function MonthArrow({
  step,
  disabled,
  move,
}: {
  step: -1 | 1;
  disabled: boolean;
  move: (step: -1 | 1) => void;
}) {
  const c = useHomeTheme();
  const Icon = step === -1 ? ChevronLeft : ChevronRight;
  return (
    <MotionPressable
      disabled={disabled}
      accessibilityState={{ disabled }}
      accessibilityLabel={
        step === -1 ? 'Previous Hijri month' : 'Next Hijri month'
      }
      style={[s.arrow, { backgroundColor: c.soft }]}
      onPress={() => move(step)}
    >
      <Icon
        size={21}
        color={disabled ? c.muted : c.accent}
        opacity={disabled ? 0.4 : 1}
      />
    </MotionPressable>
  );
}

type DatesProps = {
  calendar: CalendarMonth;
  events: MonthEvents;
  chosen: number;
  choose: (day: number) => void;
};

const gridSize = (fontScale: number) =>
  Math.ceil(49 * Math.max(1, Math.min(1.25, fontScale))) * 6;
function MonthGrid({
  calendar,
  events,
  chosen,
  todayKey,
  year,
  land,
  choose,
}: DatesProps & {
  todayKey: string;
  year: number;
  land: SharedValue<number>;
}) {
  const { fontScale } = useWindowDimensions();
  const colors = useHomeTheme();
  const rows = Math.ceil((calendar.lead + calendar.days.length) / 7);
  // Five- and six-week months share the same bounds.
  const height = gridSize(fontScale);
  const fill = useAnimatedStyle(() => ({
    opacity: Math.min(1, land.value * 1.6),
    transform: [{ scale: 0.55 + 0.45 * land.value }],
  }));
  return (
    <View style={{ height }}>
      {Array.from({ length: rows }, (_, row) => (
        <View key={row} style={s.row}>
          {weekdays.map((name, column) => {
            const date = calendar.days[row * 7 + column - calendar.lead];
            if (!date) return <View key={name} style={s.fill} />;
            return (
              <DayCell
                key={name}
                colors={colors}
                date={date}
                month={calendar.name}
                year={year}
                selected={date.day === chosen}
                today={date.key === todayKey}
                titles={events[date.day]}
                choose={choose}
                fill={fill}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
}

// One selection changes two cells. The remaining dates keep their text
// and native press targets, including when online events arrive.
const DayCell = memo(function CalendarDay({
  colors: c,
  date,
  month,
  year,
  selected,
  today,
  titles,
  choose,
  fill,
}: {
  colors: ReturnType<typeof useHomeTheme>;
  date: CalendarMonth['days'][number];
  month: string;
  year: number;
  selected: boolean;
  today: boolean;
  titles?: string[];
  choose: (day: number) => void;
  fill: ReturnType<typeof useAnimatedStyle>;
}) {
  const white = isWhiteDay(date.day);

  const label = `${today ? 'Today, ' : ''}${date.day} ${month} ${year} AH, ${
    date.weekday
  }, ${date.gregorian}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={titles ? `${label}, ${titles.join(', ')}` : label}
      onPress={() => choose(date.day)}
      style={({ pressed }) => [s.cell, pressed && s.pressed]}
    >
      <View
        style={[
          s.highlight,
          white && { backgroundColor: c.ivory },
          today && { borderColor: c.accent },
        ]}
      >
        {selected && (
          <Animated.View
            style={[s.selected, { backgroundColor: c.accent }, fill]}
          />
        )}
        <Text
          maxFontSizeMultiplier={1.25}
          style={[s.day, { color: selected ? c.paper : c.ink }]}
        >
          {date.day}
        </Text>
        <Text
          maxFontSizeMultiplier={1.1}
          numberOfLines={1}
          style={[s.sub, { color: selected ? c.paper : c.muted }]}
        >
          {date.short}
        </Text>
        {titles && (
          <View
            style={[s.dot, { backgroundColor: selected ? c.paper : c.gold }]}
          />
        )}
      </View>
    </Pressable>
  );
});

function EventList({ calendar, events, chosen, choose }: DatesProps) {
  const c = useHomeTheme();
  return (
    <>
      {calendar.days.map(date => {
        const names = events[date.day];
        if (!names) return null;
        const active = chosen === date.day;
        return (
          <MotionPressable
            key={date.key}
            accessibilityLabel={`${date.day} ${calendar.name}, ${
              date.gregorian
            }, ${names.join(', ')}`}
            accessibilityState={{ selected: active }}
            onPress={() => choose(date.day)}
            style={[s.event, { borderBottomColor: c.line }]}
          >
            <Text
              style={[s.eventDay, { color: active ? c.accent : c.gold }]}
              maxFontSizeMultiplier={1.3}
            >
              {date.day}
            </Text>
            <View style={s.fill}>
              <Text style={[s.eventName, { color: c.ink }]}>
                {names.join('\n')}
              </Text>
              <Text style={[s.caption, { color: c.muted }]}>
                {date.weekday}, {date.gregorian}
              </Text>
            </View>
          </MotionPressable>
        );
      })}
    </>
  );
}

function Upcoming({
  item,
  onPress,
}: {
  item: UpcomingEvent;
  onPress: () => void;
}) {
  const c = useHomeTheme();
  const when =
    item.days === 0 ? 'Today' : item.days === 1 ? 'Tomorrow' : `${item.days}`;
  const unit = item.days > 1 ? 'days' : null;
  return (
    <MotionPressable
      accessibilityLabel={`${item.name}, ${
        unit ? `in ${item.days} days` : when
      }, ${item.gregorian}`}
      onPress={onPress}
      style={[s.event, { borderBottomColor: c.line }]}
    >
      <View style={s.count}>
        <Text
          style={[s.countValue, { color: c.accent }, !unit && s.countWord]}
          maxFontSizeMultiplier={1.2}
        >
          {when}
        </Text>
        {unit && (
          <Text style={[s.caption, s.countUnit, { color: c.muted }]}>
            {unit}
          </Text>
        )}
      </View>
      <View style={s.fill}>
        <Text style={[s.eventName, { color: c.ink }]}>{item.name}</Text>
        <Text style={[s.caption, { color: c.muted }]}>
          {item.day} {HIJRI_MONTHS[item.month - 1]} {item.year} ·{' '}
          {item.gregorian}
        </Text>
      </View>
    </MotionPressable>
  );
}

const headline = getFontConfig(fontFamilies.headline, '800');
const bold = getFontConfig(fontFamilies.body, '700');
const semibold = getFontConfig(fontFamilies.body, '600');
const medium = getFontConfig(fontFamilies.body, '500');
const amiri = getFontConfig(fontFamilies.arabic, '400');
const s = StyleSheet.create({
  fill: { flex: 1 },
  width: { width: '100%', maxWidth: 660, alignSelf: 'center' },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    paddingHorizontal: 12,
  },
  back: { width: 64, height: 48, justifyContent: 'center', paddingLeft: 10 },
  title: {
    ...headline,
    flex: 1,
    fontSize: 20,
    includeFontPadding: false,
    color: sky.ink,
    textAlign: 'center',
  },
  today: {
    width: 64,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayText: {
    ...bold,
    color: sky.accent,
    fontSize: 14,
    includeFontPadding: false,
  },
  unavailable: { padding: 24 },
  star: { position: 'absolute', borderRadius: 2, backgroundColor: '#FFF4D6' },
  scene: {
    justifyContent: 'center',
    paddingVertical: 16,
    paddingLeft: 21,
    minHeight: 164,
  },
  moon: { position: 'absolute', right: 0, alignSelf: 'center' },
  dayText: { alignItems: 'flex-start' },
  kicker: {
    ...semibold,
    fontSize: 13,
    color: sky.accent,
    includeFontPadding: false,
  },
  dayName: {
    ...headline,
    color: sky.ink,
    lineHeight: 45,
    includeFontPadding: false,
    fontVariant: ['tabular-nums'],
  },
  arabic: {
    ...amiri,
    fontSize: 22,
    lineHeight: 36,
    color: sky.accent,
    writingDirection: 'rtl',
  },
  gregorian: { ...medium, color: sky.muted, fontSize: 14, lineHeight: 22 },
  noteSlot: {
    justifyContent: 'center',
    marginHorizontal: 10,
    marginTop: 10,
    paddingHorizontal: 15,
    paddingVertical: 12,
    borderRadius: 17,
    gap: 3,
  },
  noteDate: { ...bold, fontSize: 13, lineHeight: 20 },
  noteText: { ...medium, fontSize: 14, lineHeight: 21 },
  paper: { paddingHorizontal: 8, paddingTop: 10 },
  titles: { height: 63, overflow: 'hidden' },
  pager: { overflow: 'hidden' },
  track: { ...StyleSheet.absoluteFill },
  page: { position: 'absolute', top: 0, bottom: 0 },
  monthTitle: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 52,
  },
  arrows: {
    position: 'absolute',
    left: 6,
    justifyContent: 'space-between',
    right: 6,
    top: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  month: { ...headline, fontSize: 22, includeFontPadding: false },

  range: {
    ...medium,
    textAlign: 'center',
    fontSize: 12,
    marginTop: 3,
    includeFontPadding: false,
  },
  arrow: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  week: {
    flexDirection: 'row',
    paddingTop: 7,
    paddingBottom: 9,
    borderBottomWidth: 1,
    marginBottom: 5,
  },
  weekName: {
    ...bold,
    flex: 1,
    fontSize: 12,
    textAlign: 'center',
    includeFontPadding: false,
  },
  row: { flex: 1, flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', paddingVertical: 2 },
  pressed: { opacity: 0.65 },
  highlight: {
    flex: 1,
    borderColor: 'transparent',
    width: '94%',
    maxWidth: 56,
    borderWidth: 1.5,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: {
    position: 'absolute',
    top: -1.5,
    left: -1.5,
    right: -1.5,
    bottom: -1.5,
    borderRadius: 16,
  },
  day: {
    ...headline,
    fontSize: 18,
    includeFontPadding: false,
    fontVariant: ['tabular-nums'],
  },
  sub: { ...medium, fontSize: 10, includeFontPadding: false, marginTop: 1 },
  dot: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 7,
    paddingHorizontal: 14,
    paddingTop: 12,
  },
  legendDot: {
    position: 'relative',
    top: 0,
    right: 0,
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  legendWhite: { width: 14, height: 10, borderRadius: 4, marginLeft: 10 },
  section: {
    marginTop: 22,
    paddingTop: 18,
    borderTopWidth: 1,
    marginHorizontal: 14,
  },
  sectionTitle: { ...headline, fontSize: 19, marginBottom: 4 },
  event: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  eventDay: {
    ...headline,
    width: 40,
    fontSize: 26,
    textAlign: 'center',
    includeFontPadding: false,
    fontVariant: ['tabular-nums'],
  },
  eventName: { ...bold, fontSize: 15, lineHeight: 22 },
  count: { width: 77, alignItems: 'center' },
  countValue: {
    ...headline,
    fontSize: 26,
    includeFontPadding: false,
    fontVariant: ['tabular-nums'],
  },
  countWord: { fontSize: 14 },
  countUnit: { marginTop: 0 },
  caption: { ...medium, fontSize: 12.5, marginTop: 3 },
  body: { ...medium, fontSize: 14, lineHeight: 21 },
  empty: { paddingVertical: 8 },
  retry: { minHeight: 48, justifyContent: 'center' },
  segments: {
    flexDirection: 'row',
    borderRadius: 16,
    padding: 4,
    marginTop: 14,
  },
  thumb: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
    borderRadius: 12,
  },
  segment: {
    flex: 1,
    minHeight: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  segmentText: { ...bold, fontSize: 13, textAlign: 'center' },
  source: {
    ...medium,
    fontSize: 12,
    lineHeight: 19,
    paddingBottom: 28,
    marginTop: 26,
    marginHorizontal: 14,
  },
});

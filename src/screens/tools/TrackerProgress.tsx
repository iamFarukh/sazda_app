import { memo, useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { dayjs } from '../../utils/dayjs';
import { motion } from '../../theme/motion';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import {
  computeStreak,
  countTodayProgress,
  formatPercent,
  statsForLastNDays,
  PRAYERS_PER_DAY,
} from '../../utils/prayerTrackerStats';
import {
  type DayPrayerLog,
  usePrayerTrackerStore,
} from '../../store/prayerTrackerStore';
import { sanctuary as sky, useHomeTheme } from '../home/homeTheme';
import { TrackerSky } from './TrackerSky';

export const TrackerProgress = memo(function DailyProgress({
  selected,
  today,
  log,
  width,
  fontScale,
}: {
  selected: string;
  today: string;
  log?: DayPrayerLog;
  width: number;
  fontScale: number;
}) {
  const { prayed, missed, pending } = countTodayProgress(log);
  const fill = useSharedValue(prayed / PRAYERS_PER_DAY);
  const reduced = useReducedMotion();
  useEffect(() => {
    const target = prayed / PRAYERS_PER_DAY;
    fill.value = reduced
      ? target
      : withTiming(target, {
          duration: 300,
          easing: Easing.bezier(...motion.soft),
        });
  }, [prayed, reduced, fill]);
  const reveal = useAnimatedStyle(() => ({
    transform: [{ scaleX: fill.value }],
  }));
  const artWidth = Math.min(158, width * 0.4, width - 198 * fontScale);
  const date = dayjs(selected);
  const dayLabel =
    selected === today
      ? 'Today'
      : date.add(1, 'day').format('YYYY-MM-DD') === today
      ? 'Yesterday'
      : date.format('ddd');
  const description =
    prayed === 5
      ? 'Alhamdulillah, all five'
      : missed
      ? missed + ' missed · ' + pending + ' unmarked'
      : pending + ' unmarked';
  return (
    <View style={s.hero}>
      <View style={s.copy}>
        <Text style={s.date}>
          {dayLabel} ·{' '}
          {date.format(
            date.year() === dayjs(today).year() ? 'D MMM' : 'D MMM YYYY',
          )}
        </Text>
        <Text accessibilityLiveRegion="polite" style={s.total}>
          {prayed} of 5 prayed
        </Text>
        <View style={s.bar}>
          <Animated.View style={[s.fill, reveal]} />
          {[1, 2, 3, 4].map(i => (
            <View
              key={i}
              style={[s.gap, { left: (i * 20 + '%') as `${number}%` }]}
            />
          ))}
        </View>
        <Text style={s.summary}>{description}</Text>
      </View>
      {artWidth >= 96 && <TrackerSky width={artWidth} />}
    </View>
  );
});

export const TrackerHistory = memo(function HistorySummary({
  today,
}: {
  today: string;
}) {
  const c = useHomeTheme();
  const logs = usePrayerTrackerStore(st => st.byDay);
  const { streak, ranges } = useMemo(
    () => ({
      streak: computeStreak(logs, today),
      ranges: [7, 30].map(days => ({
        days,
        ...statsForLastNDays(logs, today, days),
      })),
    }),
    [logs, today],
  );
  return (
    <View style={[s.history, { borderColor: c.line }]}>
      <Text accessibilityRole="header" style={[s.heading, { color: c.ink }]}>
        Your progress
      </Text>
      <Text style={[s.note, { color: c.muted }]}>
        {streak
          ? 'All five prayers for ' +
            streak +
            (streak === 1 ? ' day' : ' days') +
            ' in a row.'
          : 'Mark all five prayers in a day to start a streak.'}
      </Text>
      {ranges.map(range => (
        <View key={range.days} style={s.range}>
          <View style={s.line}>
            <Text style={[s.label, { color: c.ink }]}>
              Last {range.days} days
            </Text>
            <Text style={[s.label, { color: c.accent }]}>
              {range.prayed} of {range.maxPrayers} prayed
            </Text>
          </View>
          <View style={[s.meter, { backgroundColor: c.line }]}>
            <View
              style={[
                s.meterFill,
                {
                  backgroundColor: c.accent,
                  width: ((100 * range.prayed) / range.maxPrayers +
                    '%') as `${number}%`,
                },
              ]}
            />
          </View>
          <Text style={[s.details, { color: c.muted }]}>
            {formatPercent(range.prayed, range.maxPrayers)} prayed ·{' '}
            {range.perfectDays} full {range.perfectDays === 1 ? 'day' : 'days'}{' '}
            · {range.missed} missed
          </Text>
        </View>
      ))}
      <Text style={[s.details, { color: c.muted }]}>
        Includes today. Unmarked prayers stay separate from missed prayers.
      </Text>
    </View>
  );
});
const body = getFontConfig(fontFamilies.body, '600');
const title = getFontConfig(fontFamilies.headline, '800');
const s = StyleSheet.create({
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 132,
    paddingBottom: 6,
  },
  copy: { flex: 1, gap: 4 },
  date: { ...body, fontSize: 14, color: sky.accent },
  total: {
    ...title,
    fontSize: 27,
    color: sky.ink,
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.65,
  },
  summary: { ...body, fontSize: 13, color: sky.muted, minHeight: 21 },
  bar: {
    height: 6,
    borderRadius: 4,
    overflow: 'hidden',
    backgroundColor: '#30515B',
    marginVertical: 6,
    width: '93%',
  },
  fill: {
    ...StyleSheet.absoluteFill,
    backgroundColor: sky.accent,
    transformOrigin: 'left center',
  },
  gap: {
    position: 'absolute',
    width: 4,
    height: 6,
    backgroundColor: '#082432',
  },
  history: { borderTopWidth: 1, paddingTop: 20, gap: 6 },
  heading: { ...title, fontSize: 21 },
  note: { ...body, fontSize: 14, lineHeight: 22 },
  label: { ...body, fontSize: 15 },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    rowGap: 6,
    columnGap: 10,
    flexWrap: 'wrap',
  },
  range: { gap: 9, marginVertical: 10 },
  meter: { height: 7, borderRadius: 5, overflow: 'hidden' },
  meterFill: { height: 7, borderRadius: 5 },
  details: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 13,
    lineHeight: 20,
  },
});

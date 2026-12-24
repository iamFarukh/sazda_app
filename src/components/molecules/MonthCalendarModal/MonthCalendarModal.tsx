import { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { TrueSheet } from '@lodev09/react-native-true-sheet';
import { ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import { useTrueSheetOpenSync } from '../../../hooks/useTrueSheetOpenSync';
import { useHomeTheme } from '../../../screens/home/homeTheme';
import { fontFamilies, getFontConfig } from '../../../theme/typography';
import { usePrayerTrackerStore } from '../../../store/prayerTrackerStore';
import { dayjs } from '../../../utils/dayjs';
import { countTodayProgress } from '../../../utils/prayerTrackerStats';

type Props = {
  dateTitle?: string;
  visible: boolean;
  onClose: () => void;
  selectedKey: string;
  maxKey: string;
  minKey: string;
  onSelectDate: (key: string) => void;
};
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fade = { opacity: 0.45 };
export function MonthCalendarModal({
  dateTitle,
  visible,
  onClose,
  selectedKey,
  maxKey,
  minKey,
  onSelectDate,
}: Props) {
  const c = useHomeTheme();
  const ref = useRef<TrueSheet>(null);
  const dismiss = useTrueSheetOpenSync(ref, visible, onClose);
  const logs = usePrayerTrackerStore(st => (dateTitle ? null : st.byDay));
  const today = dateTitle ? dayjs().format('YYYY-MM-DD') : maxKey;
  const [month, setMonth] = useState(() => dayjs(selectedKey).startOf('month'));
  const canPrev = month.isAfter(dayjs(minKey), 'month');
  const canNext = month.isBefore(dayjs(maxKey), 'month');
  const cells = useMemo(
    () =>
      Array.from({ length: 42 }, (_, index) => {
        const date = month.add(index - month.day(), 'day');
        return date.month() === month.month()
          ? {
              key: date.format('YYYY-MM-DD'),
              day: date.date(),
              label: date.format('dddd, D MMMM YYYY'),
            }
          : null;
      }),
    [month],
  );
  function choose(key: string) {
    onSelectDate(key);
    ref.current?.dismiss();
  }
  return (
    <TrueSheet
      ref={ref}
      name={dateTitle ? 'record-date' : 'prayer-month-calendar'}
      detents={['auto']}
      cornerRadius={28}
      backgroundColor={c.paper}
      grabber={false}
      onDidDismiss={dismiss}
    >
      <View style={s.sheet}>
        <View style={[s.handle, { backgroundColor: c.line }]} />
        <View style={s.nav}>
          <Text
            accessibilityRole="header"
            style={[s.heading, { color: c.ink }]}
          >
            {dateTitle ?? 'Prayer history'}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close calendar"
            onPress={() => ref.current?.dismiss()}
            style={[s.hit, { backgroundColor: c.soft }]}
          >
            <X size={21} color={c.ink} />
          </Pressable>
        </View>
        <View style={s.nav}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            disabled={!canPrev}
            onPress={() => setMonth(m => m.subtract(1, 'month'))}
            style={[s.hit, !canPrev && fade]}
          >
            <ChevronLeft size={23} color={c.accent} />
          </Pressable>
          <Text
            accessibilityLiveRegion="polite"
            style={[s.month, { color: c.ink }]}
          >
            {month.format('MMMM YYYY')}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next month"
            disabled={!canNext}
            onPress={() => setMonth(m => m.add(1, 'month'))}
            style={[s.hit, !canNext && fade]}
          >
            <ChevronRight size={23} color={c.accent} />
          </Pressable>
        </View>
        <View style={s.week}>
          {weekdays.map(day => (
            <Text
              key={day}
              maxFontSizeMultiplier={1.3}
              style={[s.day, { color: c.muted }]}
            >
              {day}
            </Text>
          ))}
        </View>
        <View style={s.grid}>
          {cells.map((cell, i) => {
            if (!cell) return <View key={i} style={s.cell} />;
            const { key, day, label } = cell;
            const disabled = key < minKey || key > maxKey;
            const selected = selectedKey === key;
            const { prayed, missed } = countTodayProgress(logs?.[key]);
            return (
              <Pressable
                key={key}
                disabled={disabled}
                accessibilityRole="button"
                accessibilityLabel={
                  dateTitle
                    ? label
                    : label + ', ' + prayed + ' prayed, ' + missed + ' missed'
                }
                accessibilityState={{ disabled, selected }}
                onPress={() => choose(key)}
                style={({ pressed }) => [s.cell, (disabled || pressed) && fade]}
              >
                <View
                  style={[
                    s.disk,
                    selected && { backgroundColor: c.accent },
                    !selected && key === today && { backgroundColor: c.soft },
                  ]}
                >
                  <Text
                    maxFontSizeMultiplier={1.4}
                    style={[s.date, { color: selected ? c.paper : c.ink }]}
                  >
                    {day}
                  </Text>
                  {prayed + missed > 0 && (
                    <View
                      style={[
                        s.dot,
                        {
                          backgroundColor: selected
                            ? c.paper
                            : prayed === 5
                            ? c.accent
                            : c.gold,
                        },
                      ]}
                    />
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
        <View style={[s.nav, s.bottom, { borderColor: c.line }]}>
          {!dateTitle && (
            <>
              <View style={s.legend}>
                <View style={[s.key, { backgroundColor: c.accent }]} />
                <Text style={[s.note, { color: c.muted }]}>All five</Text>
              </View>
              <View style={s.legend}>
                <View style={[s.key, { backgroundColor: c.gold }]} />
                <Text style={[s.note, { color: c.muted }]}>Other logs</Text>
              </View>
            </>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go to today"
            onPress={() => choose(today)}
            style={[s.today, { backgroundColor: c.soft }]}
          >
            <Text style={[s.date, { color: c.accent }]}>Today</Text>
          </Pressable>
        </View>
      </View>
    </TrueSheet>
  );
}
const strong = getFontConfig(fontFamilies.headline, '800');
const body = getFontConfig(fontFamilies.body, '600');
const s = StyleSheet.create({
  sheet: { paddingHorizontal: 16, paddingBottom: 20, paddingTop: 10, gap: 10 },
  handle: { alignSelf: 'center', height: 5, width: 38, borderRadius: 5 },
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  heading: { ...strong, fontSize: 22, flexShrink: 1 },
  hit: {
    height: 44,
    width: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  month: { ...strong, fontSize: 18, flexShrink: 1, textAlign: 'center' },
  week: { flexDirection: 'row' },
  day: { ...body, fontSize: 12, flex: 1, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: {
    width: '14.2857%',
    height: 46,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disk: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  date: { ...strong, fontSize: 15 },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    position: 'absolute',
    bottom: 4,
  },
  bottom: { borderTopWidth: 1, paddingTop: 10, flexWrap: 'wrap' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  key: { width: 7, height: 7, borderRadius: 4 },
  note: { ...body, fontSize: 13 },
  today: {
    minHeight: 44,
    borderRadius: 22,
    paddingHorizontal: 17,
    justifyContent: 'center',
  },
});

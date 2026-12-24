import { memo, useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import Animated, {
  ZoomIn,
  useReducedMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import {
  ChevronRight,
  SlidersHorizontal,
  Sunrise,
  Check,
} from 'lucide-react-native';
import {
  FIVE_DAILY_PRAYERS,
  usePrayerTrackerStore,
} from '../../store/prayerTrackerStore';
import { dayjs } from '../../utils/dayjs';
import { PrayerAction } from './PrayerAction';
import type { MainTabParamList } from '../../navigation/types';
import type { PrayerTimingsDay } from '../../services/prayerTimesApi';
import { useAdhanSettingsStore } from '../../store/adhanSettingsStore';
import { usePrayerReminderStore } from '../../store/prayerReminderStore';
import { getBuiltinAdhanDisplayName } from '../../constants/adhanBuiltInSounds';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import { prayerDisplayLabel } from '../../utils/prayerDisplayLabel';
import { formatHhmmTo12h } from '../../utils/prayerTimesDisplay';
import { useHomeTheme } from './homeTheme';

import { hapticLight } from '../../utils/appHaptics';
import {
  parseTimeOnLocalDay,
  type DailyPrayerName,
} from '../../utils/prayerSchedule';
import { MotionPressable } from '../../components/atoms/MotionPressable';

import { prayers } from '../../components/molecules/prayerIcons';

type Props = {
  compact?: boolean;
  dateKey: string;
  onSettings: () => void;
  selected?: keyof PrayerTimingsDay;
  previousIshaUntil?: number;
  timings: PrayerTimingsDay;
  preview?: DailyPrayerName;
  onPreview: (prayer: DailyPrayerName | null) => void;
  active: keyof PrayerTimingsDay | null;
};

export const HomePrayerTimesList = memo(function HomePrayerTimesListView({
  compact,
  dateKey,
  previousIshaUntil,
  onSettings,
  selected,
  timings,
  active,
  preview,
  onPreview,
}: Props) {
  const reduced = useReducedMotion();
  const c = useHomeTheme();
  const [edit, setEdit] = useState<DailyPrayerName | null>(null);
  useEffect(() => {
    setEdit(null);
  }, [active]);
  const target = prayers.findIndex(([n]) => n === (preview ?? selected));
  const index = useSharedValue(Math.max(0, target));
  const widthOfGroup = useSharedValue(0);
  useEffect(() => {
    if (target >= 0)
      index.value = reduced
        ? target
        : withTiming(target, {
            duration: 390,
            easing: Easing.bezier(0.25, 0.8, 0.18, 1),
          });
  }, [target, reduced, index]);
  const highlight = useAnimatedStyle(() => ({

    transform: [{ translateX: (widthOfGroup.value * index.value) / 5 }],
  }));
  const tabs = useNavigation().getParent<NavigationProp<MainTabParamList>>();
  const log = usePrayerTrackerStore(s => s.byDay[dateKey]);
  const count = FIVE_DAILY_PRAYERS.filter(
    name => log?.[name] === 'prayed',
  ).length;
  const currentPrayer =
    edit ?? FIVE_DAILY_PRAYERS.find(name => name === active);
  const openTracker = () =>
    tabs?.navigate('ToolsTab', { screen: 'PrayerTracker', initial: false });
  const master = useAdhanSettingsStore(s => s.masterEnabled);
  const sounds = useAdhanSettingsStore(s => s.byPrayer);
  const custom = useAdhanSettingsStore(s => s.customSounds);
  const enabled = usePrayerReminderStore(s => s.byPrayer);
  const { width, height, fontScale } = useWindowDimensions();
  const small = compact || height < 720;
  const rows = width < 320 || fontScale > 1.16;
  return (
    <View style={s.schedule}>
      <View style={s.heading}>
        <Text accessibilityRole="header" style={[s.title, { color: c.ink }]}>
          Today’s prayers
        </Text>
        <MotionPressable
          accessibilityRole="button"
          accessibilityLabel={`Prayer tracker, ${count} of 5 prayers marked as prayed today`}
          onPress={openTracker}
          style={s.track}
        >
          <Text style={[s.trackText, { color: c.accent }]}>
            {count ? `${count} of 5 prayed` : 'Tracker'}
          </Text>
          <ChevronRight size={16} color={c.accent} strokeWidth={2.4} />
        </MotionPressable>
      </View>
      <View
        style={!rows && s.group}
        onLayout={e => {
          widthOfGroup.value = e.nativeEvent.layout.width;
        }}
      >
        {!rows && target >= 0 && (
          <Animated.View
            pointerEvents="none"
            style={[s.highlight, { backgroundColor: c.soft }, highlight]}
          />
        )}
        {prayers.map(([name, Icon]) => {
          const current = (preview ?? selected) === name;
          const started =
            Date.now() >=
            parseTimeOnLocalDay(timings[name], new Date()).getTime();
          const prayed = log?.[name] === 'prayed';
          const label = prayerDisplayLabel(name);
          const color = current ? c.accent : c.ink;
          const periodColor = current ? c.accent : c.muted;
          const setting = sounds[name];
          const isEnabled = master && enabled[name];
          const audible = isEnabled && setting?.volumeMode !== 'SILENT';

          const description =
            !isEnabled || !setting
              ? 'Off'
              : !audible
              ? 'Silent'
              : getBuiltinAdhanDisplayName(setting.soundId) ??
                custom.find(item => item.id === setting.soundId)?.name ??
                'Custom sound';
          const time = formatHhmmTo12h(timings[name]);
          const [clock, period] = time.split(/\s+(?=[ap]m$)/i);
          return (
            <Pressable
              key={name}
              accessibilityRole="button"
              accessibilityLabel={`${label}, ${time}${
                active === name ? ', current prayer' : ''
              }${prayed ? ', prayed' : ''}. Adhan ${description}`}
              accessibilityHint={
                started
                  ? 'Tap to show prayer logging options or hold to preview'
                  : 'Tap for Adhan settings or hold to preview today’s prayer time'
              }
              delayLongPress={300}
              onLongPress={() => {
                hapticLight();
                onPreview(name);
              }}
              onPressOut={() => onPreview(null)}
              onPress={() =>
                started
                  ? setEdit(edit === name ? null : name)
                  : tabs?.navigate('ProfileTab', {
                      screen: 'AdhanSettings',
                      initial: false,
                    })
              }
              style={({ pressed }) => [
                s.cell,
                rows ? s.row : s.column,
                small && !rows && s.small,
                pressed && !preview && s.pressed,
              ]}
            >
              {current && rows && (
                <View style={[s.active, { backgroundColor: c.soft }]} />
              )}
              {prayed ? (
                <Animated.View
                  entering={reduced ? undefined : ZoomIn.duration(265)}
                  style={[s.checked, { backgroundColor: c.accent }]}
                >
                  <Check size={14} strokeWidth={3} color={c.surface} />
                </Animated.View>
              ) : (
                <Icon
                  size={22}
                  color={current ? c.accent : c.muted}
                  strokeWidth={current ? 2 : 1.6}
                />
              )}
              <Text
                adjustsFontSizeToFit
                numberOfLines={1}
                style={[s.label, rows && s.rowLabel, { color: periodColor }]}
              >
                {label}
              </Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[s.time, { color }]}
              >
                {rows ? time : clock}
              </Text>
              {!rows && period && (
                <Text style={[s.period, { color: periodColor }]}>{period}</Text>
              )}
            </Pressable>
          );
        })}
      </View>
      <View
        style={[s.footer, small && s.smallFooter, { borderTopColor: c.line }]}
      >
        <View style={s.sunrise}>
          <Sunrise size={17} color={c.accent} />
          <Text style={[s.info, { color: c.muted }]}>
            Sunrise {formatHhmmTo12h(timings.Sunrise)}
          </Text>
        </View>
        {preview ? (
          <Text style={[s.info, { color: c.muted }]}>
            {prayerDisplayLabel(preview)} · Today
          </Text>
        ) : currentPrayer ? (
          <PrayerAction
            dateKey={dateKey}
            prayer={currentPrayer}
            onTracker={openTracker}
          />
        ) : previousIshaUntil ? (
          <PrayerAction
            dateKey={dayjs(dateKey).subtract(1, 'day').format('YYYY-MM-DD')}
            prayer="Isha"
            previousIshaUntil={previousIshaUntil}
            onTracker={openTracker}
          />
        ) : (
          <MotionPressable
            accessibilityLabel="Prayer settings"
            style={s.track}
            onPress={onSettings}
          >
            <SlidersHorizontal size={16} color={c.accent} />
            <Text style={[s.info, { color: c.accent }]}> Prayer settings</Text>
            <ChevronRight size={15} color={c.accent} />
          </MotionPressable>
        )}
      </View>
    </View>
  );
});

const s = StyleSheet.create({
  schedule: { paddingBottom: 3 },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    flexWrap: 'wrap',
    marginBottom: 5,
  },
  title: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    fontSize: 28,
    includeFontPadding: false,
    letterSpacing: -0.55,
  },
  track: { flexDirection: 'row', alignItems: 'center', gap: 3, minHeight: 46 },
  trackText: {
    ...getFontConfig(fontFamilies.body, '700'),
    fontSize: 13,
    includeFontPadding: false,
  },
  group: { flexDirection: 'row' },
  highlight: {
    width:'20%',
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    borderRadius: 20,
  },
  cell: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 9,
  },
  small: { paddingVertical: 8, gap: 3 },
  column: { flex: 1 },
  row: { flexDirection: 'row', gap: 12, paddingHorizontal: 12 },
  checked: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  active: {
    ...StyleSheet.absoluteFill,
    borderRadius: 20,
    borderColor: '#FFDA9657',
    borderWidth: 1,
  },
  label: {
    ...getFontConfig(fontFamilies.body, '600'),
    fontSize: 13,
    marginTop: 2,
    maxWidth: '100%',
  },
  rowLabel: { flex: 1, fontSize: 15 },
  time: {
    ...getFontConfig(fontFamilies.headline, '700'),
    fontSize: 19,
    letterSpacing: -0.3,
    maxWidth: '100%',
  },
  period: {
    ...getFontConfig(fontFamilies.body, '600'),
    fontSize: 11,
    marginTop: -4,
  },
  pressed: { opacity: 0.6 },
  smallFooter: { paddingVertical: 4, marginTop: 7, minHeight: 50 },
  footer: {
    marginTop: 10,
    paddingHorizontal: 5,
    paddingVertical: 4,
    minHeight: 55,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  sunrise: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  info: {
    maxWidth: '100%',
    ...getFontConfig(fontFamilies.body, '600'),
    fontSize: 13,
    includeFontPadding: false,
    paddingVertical: Platform.OS === 'android' ? 1.5 : 0,
  },
});

import { Platform, StyleSheet, Text } from 'react-native';
import { Circle, CircleCheck, ChevronRight } from 'lucide-react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import {
  type FiveDailyPrayer,
  usePrayerTrackerStore,
} from '../../store/prayerTrackerStore';
import { prayerDisplayLabel } from '../../utils/prayerDisplayLabel';
import { dayjs } from '../../utils/dayjs';
import { hapticLight, hapticSuccess } from '../../utils/appHaptics';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import { MotionPressable } from '../../components/atoms/MotionPressable';
import { useHomeTheme } from './homeTheme';

type Props = {
  dateKey: string;
  prayer: FiveDailyPrayer;
  onTracker: () => void;
  previousIshaUntil?: number;
};

export function PrayerAction({
  dateKey,
  prayer,
  onTracker,
  previousIshaUntil,
}: Props) {
  const c = useHomeTheme();
  const reduced = useReducedMotion();
  const status = usePrayerTrackerStore(s => s.byDay[dateKey]?.[prayer]);
  const done = status === 'prayed';
  const missed = status === 'missed';
  const previous = previousIshaUntil !== undefined;
  const name = previous ? 'last night’s Isha' : prayerDisplayLabel(prayer);
  const Icon = missed ? ChevronRight : done ? CircleCheck : Circle;
  const action = missed
    ? `Review ${name}`
    : done
    ? previous
      ? 'Last night’s Isha  ·  Undo'
      : `${name} prayed  ·  Undo`
    : previous
    ? 'Log last night’s Isha'
    : `Mark ${name} as prayed`;
  const toggle = () => {
    // Only the explicit pre-Fajr action may edit the previous civil date.
    // Its cutoff is for the shortcut, not a ruling on the end of Isha.
    const now = dayjs();
    const validDay = previous
      ? prayer === 'Isha' &&
        now.valueOf() < previousIshaUntil &&
        now.subtract(1, 'day').format('YYYY-MM-DD') === dateKey
      : now.format('YYYY-MM-DD') === dateKey;
    const tracker = usePrayerTrackerStore.getState();
    if (missed || !validDay || tracker.byDay[dateKey]?.[prayer] !== status) {
      onTracker();
      return;
    }
    tracker.markPrayer(dateKey, prayer, done ? 'clear' : 'prayed');
    if (done) hapticLight();
    else hapticSuccess();
  };
  return (
    <MotionPressable
      onPress={toggle}
      accessibilityLabel={action}
      pressedScale={0.953}
      style={s.target}
    >
      <Animated.View
        key={status ?? 'pending'}
        entering={reduced ? undefined : FadeIn.duration(180)}
        style={[s.pill, { backgroundColor: done ? c.accent : c.soft }]}
      >
        <Icon size={17} strokeWidth={2} color={done ? c.surface : c.accent} />
        <Text style={[s.text, { color: done ? c.surface : c.accent }]}>
          {action}
        </Text>
      </Animated.View>
    </MotionPressable>
  );
}
const s = StyleSheet.create({
  target: { minHeight: 44, justifyContent: 'center', maxWidth: '100%' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 22,
  },
  text: {
    ...getFontConfig(fontFamilies.body, '700'),
    fontSize: 12,
    flexShrink: 1,
    includeFontPadding: false,
    paddingVertical: Platform.OS === 'android' ? 1.6 : 0,
  },
});

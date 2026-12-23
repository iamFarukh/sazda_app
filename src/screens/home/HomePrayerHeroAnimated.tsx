import type { ReactNode } from 'react';
import { useCountdownClock } from '../../hooks/useCountdownClock';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  FadeOutDown,
  FadeOut,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  useDerivedValue,
  type SharedValue,
} from 'react-native-reanimated';
import {
  Navigation,
  RefreshCw,
  Sunrise,
  Sun,
  Sunset,
} from 'lucide-react-native';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import { useHomeArrival } from '../../navigation/HomeArrival';
import { phase } from '../onboarding/journeyMotion';
import { motion } from '../../theme/motion';
import type { PrayerMark } from '../../store/prayerTrackerStore';
import { clockMotion } from './homeHeaderMotion';
import { homePrayerFocus, type PrayerPreview } from './homePrayerFocus';
import type { Daylight } from '../../utils/prayerHeroAmbient';
import { prayerDisplayLabel } from '../../utils/prayerDisplayLabel';
import { formatTime12h, formatCountdown } from '../../utils/prayerSchedule';
import type { UsePrayerTimesHomeResult } from '../../hooks/usePrayerTimesHome';
import { PrayerLandscape } from './PrayerLandscape';

type Props = {
  children?: ReactNode;
  light?: Daylight | null;
  live?: Daylight | null;
  quiet?: boolean;
  silence: SharedValue<number>;
  onQuiet?: () => void;
  preview?: PrayerPreview;
  mark?: PrayerMark;
  times: UsePrayerTimesHomeResult;
  scroll: SharedValue<number>;
  compactLayout?: boolean;
  topInset?: number;
  clearance?: SharedValue<number>;
  onExpand?: () => void;
};

export function countdownText(seconds: number) {
  if (seconds <= 0) return 'Now';
  if (seconds >= 3600)
    return 'In ' + formatCountdown(Math.ceil(seconds / 60) * 60000);
  if (seconds > 300) return 'In ' + Math.ceil(seconds / 60) + ' minutes';
  return 'In ' + formatCountdown(seconds * 1000).replace(/m (\d)s$/, 'm 0$1s');
}

function Countdown({
  color,
  secondary,
  target,
  name,
  upcoming,
}: {
  color: string;
  secondary: string;
  target: number;
  name: string;
  upcoming?: string;
}) {
  const reduced = useReducedMotion();
  const now = useCountdownClock(target, 300_000);
  const seconds = Math.ceil((target - now) / 1000);
  const label = countdownText(seconds);
  return (
    <View
      style={s.countdown}
      accessible
      accessibilityLabel={`${upcoming ?? name}, ${label}`}
    >
      {upcoming && (
        <Text maxFontSizeMultiplier={1.35} style={[s.upcoming, { color }]}>
          {upcoming}
        </Text>
      )}
      {reduced ? (
        <Text
          style={[s.remaining, { color: secondary }]}
          maxFontSizeMultiplier={1.35}
        >
          {label}
        </Text>
      ) : (
        <View style={s.roll}>
          {label.split('').map((char, i) => (
            <View key={i} style={s.slot}>
              <Animated.Text
                key={char}
                maxFontSizeMultiplier={1.35}
                entering={FadeInUp.duration(300)
                  .withInitialValues({ transform: [{ translateY: -9 }] })
                  .easing(Easing.bezier(...motion.soft))}
                exiting={FadeOutDown.duration(155).withTargetValues({
                  transform: [{ translateY: 8 }],
                })}
                style={[s.remaining, { color: secondary }]}
              >
                {char}
              </Animated.Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export function HomePrayerHeroAnimated({
  times,
  scroll,
  compactLayout = false,
  topInset = 0,
  clearance,
  onExpand,
  preview,
  mark,
  children,
  light = null,
  live = light,
  quiet = false,
  silence,
  onQuiet,
}: Props) {
  const {
    hero,
    coords,
    locating,
    locationError,
    locationAction,
    requestLocation,
    prayerLoading,
    waitingNightData,
    refetchPrayers,
  } = times;
  const reduced = useReducedMotion();
  const { width, height, fontScale } = useWindowDimensions();
  const short = (compactLayout || height < 720) && fontScale <= 1.16;
  const compact = short || width < 380 || fontScale > 1.12;
  const artworkHeight = Math.min(width * 0.545, short ? 182 : 282);
  const skyline = artworkHeight * 0.84;
  const ink = light?.ink ?? '#FFF9EA';
  const secondary = light?.secondary ?? '#FFE4B1';
  const controls = useAnimatedStyle(() => ({
    opacity: 1 - phase(silence.value, 0, 0.42),
  }));
  const heading = useHomeArrival(0.26, 0.76, -7);
  const focus = useHomeArrival(0.32, 0.85, 10);
  const header = useSharedValue(56);
  const labelHeight = useSharedValue(17);
  const timeHeight = useSharedValue(0);
  const clock = useDerivedValue(() =>
    clockMotion(scroll.value, header.value, compact, reduced),
  );
  const clockBottom = useDerivedValue(
    () =>
      topInset +
      clock.value.top +
      labelHeight.value +
      timeHeight.value * clock.value.scale,
  );
  const position = useAnimatedStyle(() => ({
    opacity: clearance?.value ?? 1,
    transform: [{ translateY: clock.value.translateY }],
  }));
  const size = useAnimatedStyle(() => ({
    transform: [{ scale: clock.value.scale }],
  }));
  const remainingMotion = useAnimatedStyle(() => ({
    opacity: clock.value.countdown,
  }));
  const busy = coords ? prayerLoading || waitingNightData : locating;
  const display = hero && homePrayerFocus(hero, mark, preview);
  const time = display?.time;
  const ActionIcon = coords || locationError ? RefreshCw : Navigation;
  const title = busy
    ? coords
      ? 'Loading times…'
      : 'Locating…'
    : coords
    ? 'Times unavailable'
    : 'Local prayer times';
  const action = coords ? 'Try again' : locationAction;
  const status = coords
    ? 'Check your connection and try again.'
    : locationError || 'Use your location to see today’s schedule.';
  return (
    <Animated.View style={[s.hero, { paddingBottom: skyline }]}>
      <PrayerLandscape
        artworkHeight={artworkHeight}
        clockBottom={hero ? clockBottom : undefined}
        silence={silence}
        light={light}
        live={live}
        preview={preview?.name}
        scroll={scroll}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="View peaceful landscape"
        onPress={onQuiet}
        style={[s.garden, { height: skyline - 22 }]}
      />
      <Animated.View
        pointerEvents={quiet ? 'none' : 'box-none'}
        style={controls}
        accessibilityElementsHidden={quiet}
        importantForAccessibility={quiet ? 'no-hide-descendants' : 'auto'}
      >
        <Animated.View
          style={heading}
          onLayout={event => {
            header.value =
              event.nativeEvent.layout.height - topInset + (short ? 4 : 11);
          }}
        >
          {children}
        </Animated.View>
        <Animated.View
          style={hero ? position : undefined}
          pointerEvents="box-none"
        >
          <Animated.View style={focus} pointerEvents="box-none">
            {hero && display && time ? (
              <Animated.View
                key={`${display.name}-${display.label}-${time}`}
                entering={
                  reduced
                    ? undefined
                    : FadeInDown.delay(preview ? 115 : 90)
                        .duration(preview ? 260 : 440)
                        .withInitialValues({ transform: [{ translateY: 7 }] })
                        .easing(Easing.bezier(...motion.soft))
                }
                exiting={reduced ? undefined : FadeOut.duration(120)}
                style={[s.content, short && s.short, s.readout]}
                pointerEvents="box-none"
              >
                <View
                  pointerEvents="none"
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  onLayout={event => {
                    labelHeight.value = event.nativeEvent.layout.height;
                  }}
                >
                  <Text
                    style={[s.kicker, { color: secondary }]}
                    maxFontSizeMultiplier={1.25}
                  >
                    {display.label}
                  </Text>
                </View>
                <Animated.View
                  style={[s.timeGroup, size]}
                  pointerEvents="box-none"
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${display.label}, ${display.name}, ${time}`}
                    accessibilityHint="Return to the top of Home"
                    onLayout={event => {
                      timeHeight.value = event.nativeEvent.layout.height;
                    }}
                    onPress={onExpand}
                    style={s.timeButton}
                  >
                    <View style={s.nameRow}>
                      <View
                        style={[s.flourish, { backgroundColor: secondary }]}
                      />
                      <Text
                        style={[s.name, { color: ink }]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        maxFontSizeMultiplier={1.25}
                      >
                        {display.name}
                      </Text>
                      <View
                        style={[s.flourish, { backgroundColor: secondary }]}
                      />
                    </View>
                    <Text
                      style={[
                        s.clock,
                        compact && s.compactClock,
                        { color: ink },
                      ]}
                      maxFontSizeMultiplier={1.2}
                      adjustsFontSizeToFit
                      numberOfLines={1}
                    >
                      {time.replace(/\s*[ap]m$/i, '')}
                      <Text style={s.meridiem}>
                        {time.match(/\s*[ap]m$/i)?.[0]}
                      </Text>
                    </Text>
                  </Pressable>
                  <Animated.View pointerEvents="none" style={remainingMotion}>
                    {preview ? (
                      <View style={s.countdown}>
                        <Text
                          style={[s.remaining, { color: secondary }]}
                          maxFontSizeMultiplier={1.35}
                        >
                          Release to return
                        </Text>
                      </View>
                    ) : (
                      <Countdown
                        color={ink}
                        secondary={secondary}
                        key={hero.nextPrayerAt.getTime()}
                        name={prayerDisplayLabel(hero.countdownTargetName)}
                        upcoming={display.upcoming}
                        target={hero.nextPrayerAt.getTime()}
                      />
                    )}
                  </Animated.View>
                </Animated.View>
              </Animated.View>
            ) : (
              <Animated.View
                key={title}
                entering={reduced ? undefined : FadeIn.duration(430)}
                exiting={reduced ? undefined : FadeOut.duration(120)}
                style={[s.content, short && s.short]}
              >
                <Text style={[s.prompt, { color: ink }]}>{title}</Text>
                {busy ? (
                  <ActivityIndicator
                    size="small"
                    color={ink}
                    style={s.spinner}
                  />
                ) : (
                  <>
                    <Text style={[s.promptText, { color: ink }]}>{status}</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={action}
                      onPress={coords ? refetchPrayers : requestLocation}
                      style={({ pressed }) => [s.button, pressed && s.pressed]}
                    >
                      <ActionIcon color="#103F36" size={15} />
                      <Text style={s.buttonText}>{action}</Text>
                    </Pressable>
                  </>
                )}
              </Animated.View>
            )}
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

export function PrayerGuidance({
  times,
  color,
}: {
  times: UsePrayerTimesHomeResult;
  color: string;
}) {
  const { hero } = times;
  if (!hero) return null;
  const period = hero.currentPeriod;
  const morning = period === 'MakruhSunrise';
  const evening = period === 'MakruhSunset';
  if (!morning && !evening && period !== 'MakruhBeforeDhuhr') return null;
  const Icon = morning ? Sunrise : evening ? Sunset : Sun;
  const message = morning
    ? `Estimated sunrise waiting period until ${formatTime12h(
        hero.headlineTime,
      )}. Follow your madhhab for guidance on voluntary prayers.`
    : evening
    ? 'Sunset is approaching. Follow your madhhab for guidance on voluntary prayers.'
    : hero.periodNote;
  return (
    <View style={s.note}>
      <Icon size={18} color={color} />
      <Text style={[s.noteText, { color }]}>{message}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  garden: { position: 'absolute', left: 0, right: 0, bottom: 22 },
  roll: { flexDirection: 'row', alignItems: 'center' },
  slot: { overflow: 'hidden' },
  hero: { backgroundColor: '#071E32' },
  readout: { justifyContent: 'flex-start', paddingHorizontal: 18 },
  timeGroup: {
    alignItems: 'center',
    maxWidth: '100%',
    transformOrigin: 'top center',
  },
  timeButton: { alignItems: 'center', maxWidth: '100%' },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  flourish: { height: 1, width: 29, opacity: 0.36 },
  content: {
    alignItems: 'center',
    paddingTop: 11,
    paddingBottom: 10,
    paddingHorizontal: 32,
    minHeight: 155,
    justifyContent: 'center',
  },
  short: { paddingTop: 4, paddingBottom: 6, minHeight: 138 },
  kicker: {
    ...getFontConfig(fontFamilies.body, '600'),
    fontSize: 12,
    color: '#FFE4B1',
    letterSpacing: 2.4,
    lineHeight: 17,
    textTransform: 'uppercase',
  },
  name: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    color: '#FFF4DF',
    includeFontPadding: false,
    fontSize: 44,
    lineHeight: 52,
    letterSpacing: -0.6,
    flexShrink: 1,
  },
  clock: {
    ...getFontConfig(fontFamilies.headline, '700'),
    color: '#FFFFFF',
    fontSize: 78,
    lineHeight: 87,
    letterSpacing: -3,
    marginTop: -12,
    fontVariant: ['tabular-nums'],
    includeFontPadding: false,
  },
  compactClock: { fontSize: 63, lineHeight: 74, marginTop: -9 },
  meridiem: {
    ...getFontConfig(fontFamilies.headline, '700'),
    fontSize: 28,
    letterSpacing: -0.5,
  },
  countdown: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: 14,
    rowGap: 3,
    marginTop: 3,
  },
  upcoming: {
    ...getFontConfig(fontFamilies.body, '600'),
    color: '#FFFFFF',
    fontSize: 14,
    textAlign: 'center',
  },
  remaining: {
    ...getFontConfig(fontFamilies.body, '600'),
    color: '#FFE4B1',
    fontSize: 17,
    fontVariant: ['tabular-nums'],
  },
  prompt: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    color: '#FFF1D3',
    includeFontPadding: false,
    textAlign: 'center',
    fontSize: 34,
    lineHeight: 43,
    letterSpacing: -0.55,
  },
  promptText: {
    textAlign: 'center',
    maxWidth: 280,
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 13,
    lineHeight: 19,
    marginTop: 2,
    color: '#F0F5EF',
  },
  button: {
    marginTop: 14,
    paddingHorizontal: 21,
    paddingVertical: 11,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: 24,
    backgroundColor: '#FFE5AC',
  },
  buttonText: {
    ...getFontConfig(fontFamilies.body, '800'),
    color: '#103F36',
    fontSize: 14,
    flexShrink: 1,
  },
  pressed: { opacity: 0.78 },
  spinner: { marginTop: 18 },
  note: {
    flexDirection: 'row',
    gap: 9,
    marginBottom: 16,
    paddingHorizontal: 5,
  },
  noteText: {
    ...getFontConfig(fontFamilies.body, '500'),
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
  },
});

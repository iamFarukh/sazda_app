import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { GestureDetector } from 'react-native-gesture-handler';
import { useBeadGesture } from './useBeadGesture';
import { controlsOpacity } from './tasbeehFocus';
import { RollingCount } from './RollingCount';
import { TasbeehStrand } from './TasbeehStrand';
import { sanctuary as sky } from '../../../screens/home/homeTheme';
import { fontFamilies, getFontConfig } from '../../../theme/typography';
import { motion } from '../../../theme/motion';
import { useTasbeehStore } from '../../../store/tasbeehStore';
import {
  tasbeehTapLight,
  tasbeehPhraseComplete,
  tasbeehCycleComplete,
} from '../../../utils/tasbeehHaptics';

const goalIn = FadeIn.duration(180);
const goalOut = FadeOut.duration(105);

const Face = memo(function CounterFace() {
  return (
    <Svg
      style={StyleSheet.absoluteFill}
      width="100%"
      height="100%"
      viewBox="-112 -112 224 224"
    >
      <Defs>
        <RadialGradient id="stone" cx="48%" cy="24%" rx="78%" ry="82%">
          <Stop stopColor="#186357" />
          <Stop offset="0.7" stopColor="#0C4744" />
          <Stop offset="1" stopColor="#053133" />
        </RadialGradient>
      </Defs>
      <Circle r={109} fill="url(#stone)" stroke="#427467" strokeWidth={3} />
      <Circle
        r={103}
        stroke="#DFBA7A"
        strokeOpacity={0.62}
        fill="none"
        strokeWidth={0.85}
      />
      <Circle
        r={98}
        stroke="#A0D4BA"
        strokeOpacity={0.42}
        fill="none"
        strokeWidth={1.4}
        strokeDasharray="1 5.16"
      />
      <Path
        d="M-43 -70H-14M14 -70H43M-23 75H-6M6 75H23"
        stroke="#D4B67C"
        strokeOpacity=".72"
      />
      <Path
        d="M0 -80L3 -76L7 -77L6 -73L10 -70L6 -67L7 -63L3 -64L0 -60L-3 -64L-7 -63L-6 -67L-10 -70L-6 -73L-7 -77L-3 -76Z"
        fill="none"
        stroke={sky.accent}
        strokeWidth={1.2}
      />
      <Path
        d="M0 -74L3 -70L0 -66L-3 -70Z M0 71L3 75L0 79L-3 75Z"
        fill={sky.accent}
      />
    </Svg>
  );
});

// Clip two rotating semicircles so native transforms can draw the progress
// without allocating new SVG paths or rasterizing the dial during a tap.
const ProgressHalf = memo(function ArcMask({
  progress,
  left,
  diameter,
}: {
  progress: SharedValue<number>;
  left: boolean;
  diameter: number;
}) {
  const turn = useAnimatedStyle(() => {
    const fraction = Math.min(
      1,
      Math.max(0, progress.value * 2 - (left ? 1 : 0)),
    );
    return { transform: [{ rotate: `${180 * fraction}deg` }] };
  });
  const half = diameter / 2;
  const windowX = left ? 0 : half;
  const maskX = half - windowX;
  return (
    <View style={[s.clip, { width: half, left: windowX }]}>
      <Animated.View
        style={[{ width: diameter, height: diameter, left: -windowX }, turn]}
      >
        <View style={[s.clip, { width: half, left: maskX }]}>
          <View
            style={{
              width: diameter,
              height: diameter,
              borderWidth: diameter * 0.016,
              borderRadius: half,
              borderColor: sky.accent,
              left: -maskX,
            }}
          />
        </View>
      </Animated.View>
    </View>
  );
});

const CompletionGlow = memo(function GoldenLight({
  glow,
  size,
}: {
  glow: SharedValue<number>;
  size: number;
}) {
  const halo = useAnimatedStyle(() => ({ opacity: glow.value }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { top: (-size * 41) / 320 }, halo]}
    >
      <Svg width={size} height={size} viewBox="0 0 320 320">
        <Defs>
          <RadialGradient id="finish" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop stopColor="#FFDD8E" stopOpacity="0" />
            <Stop offset="0.7" stopColor="#FFDD8E" stopOpacity=".58" />
            <Stop offset="1" stopColor="#FFBE50" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx={160} cy={160} r={154} fill="url(#finish)" />
      </Svg>
    </Animated.View>
  );
});

const Ripple = memo(function TapRipple({
  progress,
}: {
  progress: SharedValue<number>;
}) {
  const style = useAnimatedStyle(() => ({
    opacity: 0.48 * (1 - progress.value),
    transform: [{ scale: 0.61 + progress.value * 0.39 }],
  }));
  return <Animated.View pointerEvents="none" style={[s.ripple, style]} />;
});

export const TasbeehTapOrb = memo(function TapCounter({
  size,
  label,
  revision,
  focusProgress,
}: {
  focusProgress: SharedValue<number>;
  revision: number;
  size: number;
  label: string;
}) {
  const reduced = useReducedMotion();
  const count = useTasbeehStore(st => st.currentCount);
  const goal = useTasbeehStore(st => st.getTarget());
  const diameter = size * 0.7;
  const glow = useSharedValue(0);
  const progress = useSharedValue(count / goal);
  const previousRevision = useRef(revision);
  const first = useSharedValue(1);
  const second = useSharedValue(1);
  const alternate = useRef(false);
  const [message, setMessage] = useState('');
  const hint = useAnimatedStyle(() => ({
    opacity: message ? 1 : controlsOpacity(focusProgress.value),
  }));
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timeout.current), []);
  useEffect(() => {
    if (previousRevision.current === revision) return;
    previousRevision.current = revision;
    clearTimeout(timeout.current);
    setMessage('');
    first.value = second.value = 1;
    progress.value = reduced ? 0 : withTiming(0, { duration: 240 });
    glow.value = 0;
  }, [first, second, progress, reduced, revision, glow]);

  const increment = useCallback(() => {
    // Read the live store on both sides of the tap. A burst can complete a
    // phrase before React has committed its first count to the screen.
    const before = useTasbeehStore.getState();
    before.tap();
    const after = useTasbeehStore.getState();
    const cycle = after.cycles > before.cycles;
    const phrase = after.phaseIndex !== before.phaseIndex;
    const fraction = after.currentCount / after.getTarget();
    progress.value = reduced
      ? fraction
      : cycle || phrase
      ? withSequence(
          withTiming(1, { duration: 115 }),
          withTiming(0, { duration: 250 }),
        )
      : withTiming(fraction, {
          duration: 180,
          easing: Easing.bezier(...motion.soft),
        });
    if (after.hapticsEnabled) {
      if (cycle) tasbeehCycleComplete(true);
      else if (phrase) tasbeehPhraseComplete(true);
      else tasbeehTapLight(true);
    }

    if (cycle || phrase) {
      if (!reduced) {
        glow.value = withSequence(
          withTiming(cycle ? 1 : 0.62, { duration: 105 }),
          withTiming(0, { duration: cycle ? 860 : 520 }),
        );
      }
      clearTimeout(timeout.current);
      setMessage(cycle ? 'Cycle complete' : 'Phrase complete');
      timeout.current = setTimeout(() => setMessage(''), 1500);
    }
    if (!reduced) {
      const ripple = alternate.current ? first : second;
      alternate.current = !alternate.current;
      ripple.value = 0;
      ripple.value = withTiming(1, {
        duration: cycle || phrase ? 720 : 460,
        easing: Easing.out(Easing.quad),
      });
    }
  }, [first, second, progress, reduced, glow]);

  const { gesture, travel, direction, press, activate } = useBeadGesture(
    size,
    reduced,
    increment,
    revision,
  );
  const surface = useAnimatedStyle(() => ({
    opacity: reduced ? 1 - press.value * 0.2 : 1,
    transform: [{ scale: reduced ? 1 : 1 - 0.032 * press.value }],
  }));

  return (
    <View style={[s.wrap, { width: size }]}>
      <GestureDetector gesture={gesture}>
        <View
          accessible
          accessibilityRole="button"
          accessibilityLabel={`Count ${label}`}
          accessibilityValue={{
            min: 0,
            now: count,
            max: goal,
            text: `${count} of ${goal}`,
          }}
          accessibilityHint="Adds one bead"
          accessibilityActions={[{ name: 'activate' }]}
          onAccessibilityAction={e => {
            if (e.nativeEvent.actionName === 'activate') activate();
          }}
          style={[s.press, { height: size }]}
        >
          {!reduced && <CompletionGlow glow={glow} size={size} />}
          <Animated.View
            style={[
              s.middle,
              { width: diameter, height: diameter, top: size * 0.021 },
              surface,
            ]}
            pointerEvents="none"
          >
            <Face />
            <View
              style={[
                s.track,
                { height: diameter * 0.986, width: diameter * 0.986 },
              ]}
            >
              <ProgressHalf
                progress={progress}
                diameter={diameter * 0.986}
                left={false}
              />
              <ProgressHalf
                progress={progress}
                diameter={diameter * 0.986}
                left
              />
            </View>
            <RollingCount count={count} size={size} reduced={reduced} />
            <Animated.Text
              key={goal}
              entering={reduced ? undefined : goalIn}
              exiting={reduced ? undefined : goalOut}
              style={[
                s.target,
                {
                  fontSize: Math.max(14, size * 0.056),
                },
              ]}
              maxFontSizeMultiplier={1.15}
            >
              of {goal}
            </Animated.Text>
            {!reduced && (
              <>
                <Ripple progress={first} />
                <Ripple progress={second} />
              </>
            )}
          </Animated.View>
          <TasbeehStrand travel={travel} direction={direction} size={size} />
        </View>
      </GestureDetector>
      <Animated.Text
        style={[s.hint, message ? s.success : undefined, hint]}
        accessibilityLiveRegion="polite"
      >
        {message || 'Tap or swipe to count'}
      </Animated.Text>
    </View>
  );
});

const s = StyleSheet.create({
  wrap: { alignItems: 'center', paddingBottom: 10 },
  press: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  middle: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: '2%',
  },
  track: { position: 'absolute', top: '0.7%', left: '0.7%' },
  clip: { position: 'absolute', top: 0, bottom: 0, overflow: 'hidden' },
  target: {
    ...getFontConfig(fontFamilies.body, '600'),
    color: sky.accent,
    includeFontPadding: false,
  },
  ripple: {
    ...StyleSheet.absoluteFill,
    borderRadius: 999,
    borderColor: sky.accent,
    borderWidth: 1.8,
  },
  hint: {
    ...getFontConfig(fontFamilies.body, '600'),
    color: sky.muted,
    fontSize: 14,
    marginTop: 5,
    textAlign: 'center',
  },
  success: { color: sky.accent },
});

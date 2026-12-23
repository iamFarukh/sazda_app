import { useEffect } from 'react';
import { View, Text, StyleSheet, StatusBar } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  cancelAnimation,
  useReducedMotion,
  Easing,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import BootSplash from 'react-native-bootsplash';
import { useIslamicContext } from '../../hooks/useIslamicContext';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import { motion } from '../../theme/motion';
import { selectShowOnboarding, useAppStore } from '../../store/appStore';
import { useAuthStore } from '../../store/authStore';
import { SazdaMark } from '../atoms/SazdaMark';

export function AnimatedSplashScreen({
  onAnimationEnd,
}: {
  onAnimationEnd: () => void;
}) {
  const onboarding = useAppStore(selectShowOnboarding);
  const authReady = useAuthStore(s => s.authReady);
  const ready = onboarding || authReady;
  const reduced = useReducedMotion();
  const entrance = useSharedValue(0);
  const exit = useSharedValue(0);
  const { config } = useIslamicContext();
  useEffect(() => {
    if (!useAppStore.getState().replayingOnboarding) {
      BootSplash.hide({ fade: false }).catch(() => {});
    }
    if (!reduced) {
      entrance.value = withTiming(1, {
        duration: onboarding ? 700 : 460,
        easing: Easing.bezier(...motion.entrance),
      });
    }
    return () => cancelAnimation(entrance);
  }, [entrance, onboarding, reduced]);
  useEffect(() => {
    if (!ready) return;
    const duration = reduced ? 0 : onboarding ? 380 : 240;
    const leave = withTiming(
      1,
      { duration, easing: Easing.bezier(...motion.reveal) },
      done => {
        if (done) scheduleOnRN(onAnimationEnd);
      },
    );
    // First visits and explicit replays introduce the wordmark.
    exit.value = onboarding && !reduced ? withDelay(570, leave) : leave;
    return () => cancelAnimation(exit);
  }, [ready, onboarding, reduced, exit, onAnimationEnd]);
  const fade = useAnimatedStyle(() => ({ opacity: 1 - exit.value }));
  const lift = useAnimatedStyle(() => ({
    transform: [
      { translateY: reduced ? 0 : -entrance.value * (onboarding ? 58 : 0) },
      { scale: reduced ? 1 : 1 - entrance.value * 0.14 + exit.value * 0.12 },
    ],
  }));
  const name = useAnimatedStyle(() => ({
    opacity: entrance.value,
    transform: [{ translateY: (1 - entrance.value) * 14 }],
  }));
  const glow = useAnimatedStyle(() => ({ opacity: entrance.value }));
  const halo = useAnimatedStyle(() => ({
    opacity: entrance.value * 0.85,
    transform: [
      { scale: 0.84 + entrance.value * 0.16 },
      { rotate: (reduced ? 0 : (entrance.value - 1) * 12) + 'deg' },
    ],
  }));
  return (
    <Animated.View
      style={[s.container, fade]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Opening Sazda"
      accessibilityViewIsModal
    >
      <StatusBar barStyle="light-content" />
      <Animated.View style={[s.ambient, glow]} />
      <Animated.View style={lift}>
        {onboarding && !reduced && (
          <Animated.View style={[s.ring, halo]}>
            <Svg
              width={212}
              height={212}
              viewBox="-106 -106 212 212"
              accessible={false}
            >
              {Array.from({ length: 12 }, (_, i) => (
                <Path
                  key={i}
                  rotation={30 * i}
                  fill="none"
                  stroke="#FFE2A2"
                  strokeOpacity={0.6}
                  strokeWidth={1.1}
                  d="M0 -62 L15 -74 L0 -96 L-15 -74 Z M0 -62 L15 -74 L41 -71 L39 -59 L31 -54 Z"
                />
              ))}
            </Svg>
          </Animated.View>
        )}
        <SazdaMark />
      </Animated.View>
      {onboarding && !reduced && (
        <Animated.View style={[s.brand, name]}>
          <Text style={s.title} maxFontSizeMultiplier={1.2}>
            Sazda
          </Text>
          {config.mode && config.mode !== 'default' && (
            <Text style={s.message}>{config.splash.message}</Text>
          )}
        </Animated.View>
      )}
      {!ready && !reduced && (
        <View style={s.waiting}>
          <Text style={s.message}>Sazda</Text>
        </View>
      )}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#003527',
  },
  ambient: {
    ...StyleSheet.absoluteFill,
    backgroundImage:
      'linear-gradient(to bottom, #061F27, #095443 52%, #00291F)',
  },
  ring: {
    position: 'absolute',
    top: -56,
    left: -56,
    width: 212,
    height: 212,
  },
  brand: {
    position: 'absolute',
    top: '50%',
    alignItems: 'center',
    paddingTop: 34,
  },
  title: {
    ...getFontConfig(fontFamilies.headline, '700'),
    color: '#FFF6E4',
    fontSize: 43,
    letterSpacing: -1.9,
  },
  message: {
    ...getFontConfig(fontFamilies.body, '600'),
    color: '#FFE2A2',
    fontSize: 16,
    marginTop: 5,
  },
  waiting: { position: 'absolute', top: '60%', paddingTop: 26 },
});

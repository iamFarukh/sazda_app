import { useCallback, useEffect, useState } from 'react';
import {
  BackHandler,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { ArrowRight, ChevronLeft } from 'lucide-react-native';
import { useAppStore } from '../../store/appStore';
import { selectAppUnlocked, useAuthStore } from '../../store/authStore';
import { MotionPressable } from '../../components/atoms/MotionPressable';
import { SazdaMark } from '../../components/atoms/SazdaMark';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import { useHomeTheme } from '../home/homeTheme';
import { JourneyArt } from './JourneyArt';
import { hapticLight } from '../../utils/appHaptics';
import {
  boundPage,
  dragPage,
  lastPage,
  pages,
  phase,
  releasePage,
  welcomeLayout,
} from './journeyMotion';
import { JourneyMoon } from './JourneyMoon';

function PageCopy({
  index,
  progress,
  selected,
}: {
  index: number;
  progress: SharedValue<number>;
  selected: boolean;
}) {
  const c = useHomeTheme();
  const reduced = useReducedMotion();
  const copy = useAnimatedStyle(() => {
    const d = index - progress.value;
    return {
      opacity: 1 - phase(Math.abs(d), 0.14, 0.51),
      transform: reduced ? [] : [{ translateX: 48 * d }],
    };
  });
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, copy]}
      pointerEvents={selected ? 'auto' : 'none'}
      accessibilityElementsHidden={!selected}
      importantForAccessibility={selected ? 'auto' : 'no-hide-descendants'}
    >
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.copyWrap}
        bounces={false}
      >
        <View style={s.copy}>
          <Text
            accessibilityRole="header"
            accessibilityLiveRegion="polite"
            style={[s.title, { color: c.ink }]}
          >
            {pages[index].title}
          </Text>
          <Text style={[s.body, { color: c.muted }]}>{pages[index].body}</Text>
        </View>
      </ScrollView>
    </Animated.View>
  );
}

export function OnboardingScreen() {
  const c = useHomeTheme();
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const complete = useAppStore(s => s.completeOnboarding);
  const beginExit = useAppStore(s => s.beginOnboardingExit);
  const exitKind = useAppStore(s => s.onboardingExit);
  const replaying = useAppStore(s => s.replayingOnboarding);
  const unlocked = useAuthStore(selectAppUnlocked);
  const guest = useAuthStore(s => s.guestSession);
  const finishLabel = !unlocked
    ? 'Get started'
    : guest
    ? 'Continue as guest'
    : 'Back to Home';
  const [selected, setSelected] = useState(0);
  const progress = useSharedValue(0);
  const start = useSharedValue(0);
  const exit = useSharedValue(0);
  const top = insets.top + 6;
  const compact = height < 710 || fontScale > 1.26;
  const artHeight = Math.max(
    top + 54,
    Math.min(
      height * (compact ? 0.5 : 0.565),
      height - insets.bottom - 140 - 160 * Math.min(fontScale, 1.6),
    ),
  );
  const { skyHeight, markY } = welcomeLayout(height, insets.top);
  const finishing = exitKind === 'finish';
  const exiting = exitKind !== null;
  const reveal = finishing && !reduced;
  // Keep the last screen mounted until the live destination is visible below it.
  useEffect(() => {
    if (!exiting) return;
    exit.value = withTiming(
      1,
      {
        duration: reduced ? 0 : finishing ? 1280 : 290,
        easing: Easing.linear,
      },
      done => {
        if (done) scheduleOnRN(complete);
      },
    );
    return () => cancelAnimation(exit);
  }, [complete, exit, exiting, finishing, reduced]);

  useAnimatedReaction(
    () => Math.round(progress.value),
    (page, previous) => {
      if (previous !== null && page !== previous)
        scheduleOnRN(setSelected, page);
    },
  );

  const pan = usePanGesture({
    enabled: !exiting,
    activeOffsetX: [-9, 9],
    failOffsetY: [-14, 14],
    averageTouches: true,
    onActivate: () => {
      'worklet';
      cancelAnimation(progress);
      start.value = progress.value;
    },
    onUpdate: e => {
      'worklet';
      if (!reduced)
        progress.value = dragPage(
          start.value,
          start.value - e.translationX / width,
        );
    },
    onDeactivate: e => {
      'worklet';
      const velocity = -e.velocityX / width;
      const target = e.canceled
        ? Math.round(start.value)
        : releasePage(
            start.value,
            start.value - e.translationX / width,
            velocity,
          );
      progress.value = reduced
        ? target
        : withSpring(target, {
            stiffness: 104,
            damping: 20,
            mass: 1,
            overshootClamping: true,
            velocity:
              (target - progress.value) * velocity > 0
                ? Math.max(-2, Math.min(2, velocity))
                : 0,
          });
    },
  });
  const go = useCallback(
    (next: number) => {
      if (exiting) return;
      hapticLight();
      progress.value = reduced
        ? next
        : withTiming(next, {
            duration: Math.min(next, selected) >= 1 ? 1220 : 1020,
            easing: Easing.bezier(0.32, 0.06, 0.56, 1),
          });
    },
    [exiting, progress, reduced, selected],
  );

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (exiting) return true;
      if (selected > 0) go(selected - 1);
      else if (replaying) beginExit('skip');
      else return false;
      return true;
    });
    return () => sub.remove();
  }, [beginExit, exiting, go, replaying, selected]);

  const indicator = useAnimatedStyle(() => {
    const p = progress.value;
    const part = p - Math.floor(p);
    return {
      transform: [
        { translateX: p * 28 },
        { scaleX: 1 + part * (1 - part) * 1.65 },
      ],
    };
  });
  const brand = useAnimatedStyle(() => ({
    opacity: 1 - phase(progress.value, 0, 0.5),
  }));
  const back = useAnimatedStyle(() => ({
    opacity: phase(progress.value, 0.45, 0.95),
  }));
  const nextAction = useAnimatedStyle(() => {
    const t = phase(progress.value, lastPage - 0.7, lastPage - 0.3);
    return { opacity: 1 - t, transform: [{ translateY: -28 * fontScale * t }] };
  });
  const finalAction = useAnimatedStyle(() => {
    const t = phase(progress.value, lastPage - 0.7, lastPage - 0.3);
    return {
      opacity: t,
      transform: [{ translateY: 28 * fontScale * (1 - t) }],
    };
  });
  const dissolve = useAnimatedStyle(() => ({
    opacity: 1 - phase(exit.value, reveal ? 0.54 : 0, reveal ? 0.82 : 0.65),
  }));
  const controls = useAnimatedStyle(() => ({
    opacity: 1 - phase(exit.value, 0, reveal ? 0.29 : 0.8),
    transform: [{ translateY: reveal ? 16 * phase(exit.value, 0, 0.32) : 0 }],
  }));
  const sheet = useAnimatedStyle(() => ({
    opacity: 1 - phase(exit.value, reveal ? 0.82 : 0.65, 1),
    transform: [
      {
        translateY:
          reveal && !unlocked
            ? (skyHeight - 28 - artHeight) * phase(exit.value, 0.1, 0.54)
            : 0,
      },
    ],
  }));
  // Align the moon with the bead ring inside the aspect-fitted SVG.
  const sceneHeight = artHeight + 32;
  const artScale = Math.min(
    (sceneHeight * 0.59) / 255,
    Math.min(width * 0.97, 540) / 360,
  );
  const beadY = sceneHeight * 0.645 - 23.5 * artScale;
  const label = selected === lastPage ? finishLabel : 'Continue';
  return (
    <GestureDetector gesture={pan}>
      <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
        <StatusBar barStyle="light-content" />
        <Animated.View pointerEvents={exiting ? 'none' : 'auto'} style={s.root}>
          <Animated.View
            renderToHardwareTextureAndroid={exiting}
            style={[s.landscape, { height: sceneHeight }, dissolve]}
          >
            <JourneyArt
              progress={progress}
              exit={exit}
              reveal={reveal}
              artScale={artScale}
            />
          </Animated.View>
          <Animated.View
            pointerEvents="none"
            style={[
              s.sheet,
              { top: artHeight, height, backgroundColor: c.paper },
              sheet,
            ]}
          />
          <Animated.View style={[s.pager, { marginTop: artHeight }, controls]}>
            {pages.map((p, index) => (
              <PageCopy
                key={p.title}
                index={index}
                selected={selected === index}
                progress={progress}
              />
            ))}
          </Animated.View>
          <Animated.View
            style={[
              s.header,
              { top, left: 20 + insets.left, right: 20 + insets.right },
              controls,
            ]}
            pointerEvents="box-none"
          >
            <Animated.View
              style={[s.brand, brand]}
              pointerEvents="none"
              accessibilityElementsHidden={selected > 0}
              importantForAccessibility={
                selected > 0 ? 'no-hide-descendants' : 'auto'
              }
            >
              <SazdaMark size={30} />
              <Text style={s.brandName} maxFontSizeMultiplier={1.25}>
                Sazda
              </Text>
            </Animated.View>
            <Animated.View
              style={[s.backSlot, back]}
              pointerEvents={selected > 0 ? 'auto' : 'none'}
              accessibilityElementsHidden={!selected}
              importantForAccessibility={
                selected ? 'auto' : 'no-hide-descendants'
              }
            >
              <MotionPressable
                accessibilityLabel="Back"
                style={s.back}
                onPress={() => go(boundPage(selected - 1))}
              >
                <ChevronLeft size={23} color="white" />
              </MotionPressable>
            </Animated.View>
            <MotionPressable
              accessibilityLabel="Skip onboarding"
              onPress={() => beginExit('skip')}
              style={s.skip}
            >
              <Text style={s.skipText}>Skip</Text>
            </MotionPressable>
          </Animated.View>
          <Animated.View
            style={[
              s.footer,
              {
                paddingBottom: insets.bottom + 14,
                paddingHorizontal: 26 + Math.max(insets.left, insets.right),
              },
              controls,
            ]}
          >
            <View
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel="Introduction"
              accessibilityValue={{
                min: 1,
                max: pages.length,
                now: selected + 1,
              }}
              style={s.track}
            >
              {pages.map(p => (
                <View
                  key={p.title}
                  style={[s.dot, { backgroundColor: c.line }]}
                />
              ))}
              <Animated.View
                style={[s.cursor, { backgroundColor: c.accent }, indicator]}
              />
            </View>
            <MotionPressable
              onPress={() => {
                if (selected === lastPage) beginExit('finish');
                else go(selected + 1);
              }}
              style={[s.cta, { backgroundColor: c.accent }]}
              accessibilityLabel={label}
            >
              <Animated.View style={[s.action, s.next, nextAction]}>
                <Text style={[s.label, { color: c.surface }]}>Continue</Text>
                <ArrowRight color={c.surface} size={20} strokeWidth={2.2} />
              </Animated.View>
              <Animated.View style={[s.action, finalAction]}>
                <Text style={[s.label, { color: c.surface }]}>
                  {finishLabel}
                </Text>
                <ArrowRight color={c.surface} size={20} strokeWidth={2.2} />
              </Animated.View>
            </MotionPressable>
          </Animated.View>
        </Animated.View>
        <JourneyMoon
          progress={progress}
          exit={exit}
          reveal={reveal}
          width={width}
          skyY={sceneHeight * 0.29}
          artScale={artScale}
          beadY={beadY}
          landY={unlocked ? height * 0.39 : markY}
        />
      </View>
    </GestureDetector>
  );
}
const s = StyleSheet.create({
  root: { flex: 1 },
  pager: { flex: 1, direction: 'ltr' },
  landscape: { position: 'absolute', top: 0, left: 0, right: 0 },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
  },
  backSlot: { position: 'absolute', left: 0 },
  header: {
    position: 'absolute',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brand: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  brandName: {
    ...getFontConfig(fontFamilies.headline, '800'),
    fontSize: 23,
    letterSpacing: -0.95,
    color: '#FFFCF0',
  },
  skip: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 12 },
  skipText: {
    ...getFontConfig(fontFamilies.body, '600'),
    color: 'white',
    fontSize: 15,
  },
  back: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: '#FFFFFF1F',
  },
  copyWrap: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    paddingHorizontal: 28,
  },
  copy: { alignItems: 'center', maxWidth: 416, gap: 14 },
  title: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    fontSize: 37,
    lineHeight: 49,
    letterSpacing: -1.15,
    textAlign: 'center',
    includeFontPadding: false,
  },
  body: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 16,
    lineHeight: 25,
    textAlign: 'center',
    maxWidth: 340,
  },
  footer: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    alignItems: 'center',
    gap: 25,
    paddingTop: 6,
  },
  track: {
    width: pages.length * 28 - 4,
    height: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    direction: 'ltr',
  },
  dot: { height: 5, borderRadius: 3, width: 24 },
  cursor: {
    position: 'absolute',
    left: 0,
    width: 24,
    height: 6,
    borderRadius: 4,
  },
  action: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  next: { position: 'absolute' },
  cta: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    minHeight: 59,
    alignSelf: 'stretch',
    borderRadius: 32,
  },
  label: {
    ...getFontConfig(fontFamilies.body, '700'),
    fontSize: 16,
    textAlign: 'center',
    flexShrink: 1,
  },
});

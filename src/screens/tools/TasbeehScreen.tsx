import { memo, useCallback, useLayoutEffect, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  controlsOpacity,
  focusGeometry,
  useTasbeehDock,
} from '../../components/organisms/TasbeehCounter/tasbeehFocus';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  useFocusEffect,
  useNavigation,
  usePreventRemove,
} from '@react-navigation/native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  withSpring,
} from 'react-native-reanimated';
import {
  ArrowLeft,
  ChevronsUpDown,
  Maximize2,
  Minimize2,
  Pencil,
  RotateCcw,
  Vibrate,
  VibrateOff,
} from 'lucide-react-native';
import { TasbeehGeometricBackground } from '../../components/organisms/TasbeehCounter/TasbeehGeometricBackground';
import { TasbeehTapOrb } from '../../components/organisms/TasbeehCounter/TasbeehTapOrb';
import { TasbeehOptions } from '../../components/organisms/TasbeehCounter/TasbeehOptions';
import { DhikrSheet } from '../../components/organisms/TasbeehCounter/DhikrSheet';
import { DHIKR_BY_ID } from '../../store/tasbeehDhikr';
import { MotionPressable } from '../../components/atoms/MotionPressable';
import { useAfterFirstFrame } from '../../hooks/useAfterFirstFrame';
import { FocusedStatusBar } from '../../components/atoms/FocusedStatusBar';
import { hero } from '../../components/organisms/TabHero';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import { motion } from '../../theme/motion';
import { sanctuary as sky, useHomeTheme } from '../home/homeTheme';
import {
  PHASE_ORDER,
  TASBEEH_DISPLAY_TITLE,
  TASBEEH_EN_SUBTITLE,
  type TasbeehGoalMode,
  useTasbeehStore,
} from '../../store/tasbeehStore';
import { useAuthStore } from '../../store/authStore';
import {
  pullAndMergeTasbeeh,
  setTasbeehSyncUser,
} from '../../services/firebase/tasbeehCloudSync';

const arabic = {
  subhan: 'سُبْحَانَ اللَّهِ',
  hamd: 'الْحَمْدُ لِلَّهِ',
  takbir: 'اللَّهُ أَكْبَرُ',
};
const choices = [
  [
    'traditional33',
    'After Salah',
    '3 phrases',
    'After Salah. SubhanAllah 33, Alhamdulillah 33 and Allahu Akbar 34',
  ],
  ['single100', '100 times', 'One dhikr', 'One dhikr, 100 times'],
  ['custom', 'Custom', '', 'Custom goal'],
] as const;
const colorFade = {
  transitionProperty: 'color',
  transitionDuration: 200,
} as const;

const goalTiming = { duration: 220, easing: Easing.bezier(...motion.soft) };
const reflow = LinearTransition.duration(245).easing(
  Easing.bezier(...motion.soft),
);
const phraseIn = FadeIn.duration(190);
const phraseOut = FadeOut.duration(120);

// Keep the full rail in layout, including single-phrase goals. Only the
// middle dot changes sides, slipping underneath the travelling gold pill.
const dotWidth = 7;
const pillWidth = 25;
const stride = dotWidth + 6;
const PhaseSteps = memo(function TasbeehPhaseSteps({
  visible,
  index,
}: {
  visible: boolean;
  index: number;
}) {
  const reduced = useReducedMotion();
  const presence = useSharedValue(visible ? 1 : 0);
  const position = useSharedValue(index);
  useLayoutEffect(() => {
    const to = visible ? 1 : 0;
    presence.value = reduced ? to : withTiming(to, goalTiming);
    if (visible)
      position.value = reduced ? index : withTiming(index, goalTiming);
  }, [visible, index, reduced, presence, position]);
  const reveal = useAnimatedStyle(() => ({
    opacity: presence.value,
    transform: [{ scale: 0.84 + 0.16 * presence.value }],
  }));
  const active = useAnimatedStyle(() => ({
    transform: [{ translateX: stride * position.value }],
  }));
  const middle = useAnimatedStyle(() => ({
    backgroundColor: position.value > 1 ? sky.muted : sky.line,
    transform: [
      {
        translateX:
          stride + (pillWidth - dotWidth) * Math.max(0, 1 - position.value),
      },
    ],
  }));
  return (
    <Animated.View
      accessible={visible}
      accessibilityLabel={visible ? `Phrase ${index + 1} of 3` : undefined}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
      pointerEvents="none"
      style={[s.steps, reveal]}
    >
      <View style={[s.step, s.past]} />
      <Animated.View style={[s.step, middle]} />
      <View style={[s.step, s.last]} />
      <Animated.View style={[s.step, s.current, active]} />
    </Animated.View>
  );
});

const Header = memo(function TasbeehHeader({
  onFocus,
}: {
  onFocus: () => void;
}) {
  const navigation = useNavigation();
  const enabled = useTasbeehStore(st => st.hapticsEnabled);
  const Icon = enabled ? Vibrate : VibrateOff;
  const { top } = useSafeAreaInsets();
  return (
    <View style={[hero.top, { paddingTop: top + 4 }]}>
      <View style={[hero.topRow, s.header]}>
        <View style={s.actions}>
          <MotionPressable
            accessibilityLabel="Back"
            style={s.hit}
            onPress={() => navigation.goBack()}
          >
            <ArrowLeft size={23} color={sky.ink} />
          </MotionPressable>
        </View>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={1.4}
          style={s.title}
        >
          Tasbeeh
        </Text>
        <View style={s.actions}>
          <MotionPressable
            accessibilityLabel="Enter focus mode"
            accessibilityHint="Hide settings and navigation while counting"
            style={s.hit}
            onPress={onFocus}
          >
            <Maximize2 size={19} color={sky.ink} />
          </MotionPressable>
          <MotionPressable
            accessibilityRole="switch"
            accessibilityLabel="Vibration"
            accessibilityState={{ checked: enabled }}
            style={[s.hit, s.vibrate, enabled && s.enabled]}
            onPress={() =>
              useTasbeehStore.getState().setHapticsEnabled(!enabled)
            }
          >
            <Icon size={20} color={enabled ? sky.accent : sky.muted} />
          </MotionPressable>
        </View>
      </View>
    </View>
  );
});

const Controls = memo(function CounterControls({
  onReset,
}: {
  onReset: () => void;
}) {
  const c = useHomeTheme();
  const reduced = useReducedMotion();
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 330;
  const mode = useTasbeehStore(st => st.goalMode);
  const custom = useTasbeehStore(st => st.customTarget);
  const cycles = useTasbeehStore(st => st.cycles);
  const [choice, setChoice] = useState<
    TasbeehGoalMode | 'reset' | 'clear' | null
  >(null);
  const index = choices.findIndex(([id]) => id === mode);
  const rail = useSharedValue(0);
  const position = useSharedValue(index);
  useLayoutEffect(() => {
    position.value = reduced ? index : withTiming(index, goalTiming);
  }, [index, position, reduced]);
  const pill = useAnimatedStyle(() => ({
    width: rail.value / choices.length,
    transform: [{ translateX: (position.value * rail.value) / choices.length }],
  }));
  const choose = (next: TasbeehGoalMode) => {
    const store = useTasbeehStore.getState();
    if (next === 'custom') setChoice(next);
    else if (store.goalMode !== next) {
      if (store.currentCount || store.phaseIndex) setChoice(next);
      else {
        store.setGoalMode(next);
        onReset();
      }
    }
  };
  const reset = () => {
    const store = useTasbeehStore.getState();
    setChoice(store.currentCount > 0 ? 'reset' : 'clear');
  };
  return (
    <View style={hero.seam}>
      <View style={[hero.paper, { backgroundColor: c.paper }]}>
        <View style={s.controls}>
          <View
            style={[
              s.modes,
              compact && s.vertical,
              { backgroundColor: c.surface, borderColor: c.line },
            ]}
            accessibilityRole="radiogroup"
            onLayout={e => {
              rail.value = e.nativeEvent.layout.width - 10;
            }}
          >
            {!compact && (
              <Animated.View
                pointerEvents="none"
                style={[s.pill, { backgroundColor: c.accent }, pill]}
              />
            )}
            {choices.map(([id, label, note, description]) => {
              const active = id === mode;
              const color = active ? c.paper : c.ink;
              const sub = active ? c.paper : c.muted;
              const caption = id === 'custom' ? `${custom} times` : note;
              return (
                <MotionPressable
                  key={id}
                  accessibilityRole="radio"
                  accessibilityLabel={
                    id === 'custom'
                      ? `Custom goal, ${custom} times. Edit goal`
                      : description
                  }
                  accessibilityState={{ checked: active }}
                  onPress={() => choose(id)}
                  style={[
                    s.mode,
                    !compact && s.column,
                    compact && active && { backgroundColor: c.accent },
                  ]}
                >
                  <Animated.Text
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.3}
                    style={[s.modeText, !reduced && colorFade, { color }]}
                  >
                    {label}
                  </Animated.Text>
                  <View style={s.noteRow}>
                    <Animated.Text
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.3}
                      style={[
                        s.modeNote,
                        !reduced && colorFade,
                        { color: sub },
                      ]}
                    >
                      {caption}
                    </Animated.Text>
                    {id === 'custom' && <Pencil size={11} color={sub} />}
                  </View>
                </MotionPressable>
              );
            })}
          </View>
          <View style={s.summary}>
            <Text style={[s.caption, { color: c.muted }]}>
              {cycles} {cycles === 1 ? 'cycle' : 'cycles'} complete
            </Text>
            <MotionPressable
              accessibilityLabel="Reset Tasbeeh"
              style={s.reset}
              onPress={reset}
            >
              <RotateCcw size={16} color={c.accent} />
              <Text style={[s.modeText, { color: c.accent }]}>Reset</Text>
            </MotionPressable>
          </View>
        </View>
      </View>
      {choice && (
        <TasbeehOptions
          choice={choice}
          close={() => setChoice(null)}
          onReset={onReset}
        />
      )}
    </View>
  );
});

export function TasbeehScreen() {
  const { width, height, fontScale } = useWindowDimensions();
  const { top, left, right, bottom } = useSafeAreaInsets();
  const uid = useAuthStore(st => st.firebaseUser?.uid ?? null);
  const mode = useTasbeehStore(st => st.goalMode);
  const index = useTasbeehStore(st => st.phaseIndex);
  const phase = PHASE_ORDER[index] ?? 'subhan';
  const classic = mode === 'traditional33';
  const reduced = useReducedMotion();
  const [revision, setRevision] = useState(0);
  const ready = useAfterFirstFrame();
  const [focus, setFocus] = useState(false);
  const progress = useSharedValue(0);
  const viewport = useSharedValue(0);
  const counterEnd = useSharedValue(0);
  const setMode = useCallback(
    (next: boolean) => {
      setFocus(next);
      useTasbeehDock.setState({ hidden: next });
      const to = next ? 1 : 0;
      progress.value = reduced
        ? to
        : withSpring(to, {
            duration: 710,
            dampingRatio: 0.9,
            overshootClamping: true,
          });
    },
    [progress, reduced],
  );
  const enterFocus = useCallback(() => setMode(true), [setMode]);
  const exitFocus = useCallback(() => setMode(false), [setMode]);
  usePreventRemove(focus, exitFocus);
  useFocusEffect(
    useCallback(() => {
      useTasbeehDock.setState({ progress, hidden: false });
      return () => {
        if (useTasbeehDock.getState().progress === progress) {
          useTasbeehDock.setState({ progress: null, hidden: false });
        }
        progress.value = 0;
        setFocus(false);
      };
    }, [progress]),
  );
  const reset = useCallback(() => setRevision(n => n + 1), []);
  useFocusEffect(
    useCallback(() => {
      setTasbeehSyncUser(uid);
      if (uid) pullAndMergeTasbeeh(uid);
    }, [uid]),
  );
  const size = Math.floor(
    Math.min(
      352,
      width - left - right - 36,
      Math.max(218, height - top - bottom - 454),
    ),
  );
  const dhikrId = useTasbeehStore(st => st.dhikr);
  const dhikr = DHIKR_BY_ID[dhikrId] ?? DHIKR_BY_ID.subhan;
  const [picking, setPicking] = useState(false);
  const name = classic ? TASBEEH_DISPLAY_TITLE[phase] : dhikr.title;
  const script = classic ? arabic[phase] : dhikr.arabic;
  const meaning = classic ? TASBEEH_EN_SUBTITLE[phase] : dhikr.meaning;
  const scriptSize = script.length > 40 ? 25 : script.length > 22 ? 30 : 36;
  const nameSize = name.length > 24 ? 18 : name.length > 15 ? 20 : 22;
  // Keep the same scroll surface, gesture target and strand at every point.
  // The native view tree stays laid out even when the controls leave the screen.
  const availableWidth = width - left - right;
  const counterMotion = useAnimatedStyle(() => {
    const p = progress.value;
    const { shift, scale } = focusGeometry(
      size,
      availableWidth,
      viewport.value - counterEnd.value,
    );
    return {
      transform: [{ translateY: shift * p }, { scale: 1 + (scale - 1) * p }],
    };
  });
  const phraseMotion = useAnimatedStyle(() => {
    const { shift } = focusGeometry(
      size,
      availableWidth,
      viewport.value - counterEnd.value,
    );
    return { transform: [{ translateY: shift * 0.45 * progress.value }] };
  });
  const nameMotion = useAnimatedStyle(() => ({
    transform: [{ translateX: 13 * progress.value }],
  }));
  const decorations = useAnimatedStyle(() => ({
    opacity: controlsOpacity(progress.value),
  }));
  const headerMotion = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - 2.2 * progress.value),
    transform: [{ translateY: -18 * progress.value }],
  }));
  const exitMotion = useAnimatedStyle(() => ({
    opacity: Math.max(0, (progress.value - 0.46) / 0.54),
    transform: [{ translateX: 12 * (1 - progress.value) }],
  }));
  const panelMotion = useAnimatedStyle(() => ({
    opacity: controlsOpacity(progress.value),
    transform: [{ translateY: 24 * progress.value }],
  }));
  return (
    <View style={[s.fill, { paddingLeft: left, paddingRight: right }]}>
      <FocusedStatusBar barStyle="light-content" />
      <View style={hero.top}>
        <Animated.View
          style={headerMotion}
          pointerEvents={focus ? 'none' : 'auto'}
          accessibilityElementsHidden={focus}
          importantForAccessibility={focus ? 'no-hide-descendants' : 'auto'}
        >
          <Header onFocus={enterFocus} />
        </Animated.View>
        <Animated.View
          style={[s.focusHeader, { top: top + 12 }, exitMotion]}
          pointerEvents={focus ? 'auto' : 'none'}
          accessibilityElementsHidden={!focus}
          importantForAccessibility={focus ? 'auto' : 'no-hide-descendants'}
        >
          <MotionPressable
            accessibilityLabel="Exit focus mode"
            onPress={exitFocus}
            style={s.exit}
          >
            <Minimize2 size={16} color={sky.muted} />
            <Text style={s.exitText}>Exit focus</Text>
          </MotionPressable>
        </Animated.View>
      </View>
      <ScrollView
        onLayout={e => {
          viewport.value = e.nativeEvent.layout.height;
        }}
        contentContainerStyle={[hero.sky, s.scroll]}
        showsVerticalScrollIndicator={false}
        overScrollMode="never"
      >
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, decorations]}
        >
          {ready && <TasbeehGeometricBackground />}
        </Animated.View>
        <View style={s.space} />
        <Animated.View
          layout={reduced ? undefined : reflow}
          style={[
            s.phrase,
            { paddingHorizontal: Math.min(width * 0.16, 80) },
            phraseMotion,
          ]}
        >
          <Animated.View
            key={classic ? phase : dhikr.id}
            entering={reduced ? undefined : phraseIn}
            exiting={reduced ? undefined : phraseOut}
          >
            <MotionPressable
              accessibilityLabel={
                focus ? `${name}. ${meaning}` : 'Choose dhikr'
              }
              accessibilityValue={
                focus ? undefined : { text: `${name}. ${meaning}` }
              }
              accessibilityState={focus ? undefined : { expanded: picking }}
              disabled={focus}
              accessibilityRole={focus ? 'text' : 'button'}
              accessibilityHint={focus ? undefined : 'Choose a different dhikr'}
              onPress={() => setPicking(true)}
              style={s.chooser}
            >
              <Text
                style={[
                  s.arabic,
                  { fontSize: scriptSize, lineHeight: scriptSize * 1.66 },
                ]}
                maxFontSizeMultiplier={1.25}
              >
                {script}
              </Text>
              <View style={s.nameRow}>
                <Animated.View
                  pointerEvents="none"
                  style={[StyleSheet.absoluteFill, s.pickerPill, decorations]}
                />
                <Animated.Text
                  style={[s.name, { fontSize: nameSize }, nameMotion]}
                  maxFontSizeMultiplier={1.45}
                >
                  {name}
                </Animated.Text>
                <Animated.View style={decorations}>
                  <ChevronsUpDown
                    size={18}
                    color={sky.accent}
                    strokeWidth={2.4}
                  />
                </Animated.View>
              </View>
              <Text style={s.meaning}>{meaning}</Text>
            </MotionPressable>
          </Animated.View>
          <PhaseSteps visible={classic} index={index} />
        </Animated.View>
        <View style={s.space} />
        <Animated.View
          layout={reduced ? undefined : reflow}
          onLayout={e => {
            const { y, height: h } = e.nativeEvent.layout;
            counterEnd.value = y + h;
          }}
          style={[s.counter, fontScale > 1.4 && s.large, counterMotion]}
        >
          <TasbeehTapOrb
            revision={revision}
            label={name}
            size={size}
            focusProgress={progress}
          />
        </Animated.View>
        <View style={s.space} />
        <Animated.View
          pointerEvents={focus ? 'none' : 'auto'}
          accessibilityElementsHidden={focus}
          importantForAccessibility={focus ? 'no-hide-descendants' : 'auto'}
          style={[s.panel, panelMotion]}
        >
          <Controls onReset={reset} />
        </Animated.View>
      </ScrollView>
      {picking && (
        <DhikrSheet close={() => setPicking(false)} onReset={reset} />
      )}
    </View>
  );
}
const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: sky.paper },
  scroll: { flexGrow: 1, paddingTop: 4 },
  space: { flexGrow: 1 },
  // Bleed the paper past the viewport by one point to cover pixel rounding
  // between the scroll view and the independently positioned dock.
  panel: { paddingTop: 14, marginBottom: -1 },
  header: { paddingHorizontal: 14 },
  actions: { width: 88, flexDirection: 'row', alignItems: 'center' },
  focusHeader: { position: 'absolute', right: 18 },
  exit: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingHorizontal: 14,
    gap: 8,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: sky.line,
  },
  exitText: {
    ...getFontConfig(fontFamilies.body, '600'),
    color: sky.muted,
    fontSize: 14,
  },
  hit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vibrate: { borderRadius: 22, borderWidth: 1, borderColor: sky.line },
  enabled: { backgroundColor: sky.surface },
  title: {
    ...getFontConfig(fontFamilies.headline, '800'),
    fontSize: 22,
    color: sky.ink,
    flexShrink: 1,
  },
  phrase: {
    alignItems: 'center',
    minHeight: 142,
    justifyContent: 'center',
    paddingBottom: 5,
  },
  arabic: {
    ...getFontConfig(fontFamilies.arabic, '400'),
    color: sky.accent,
    textAlign: 'center',
    fontSize: 36,
    lineHeight: 60,
    writingDirection: 'rtl',
  },
  chooser: { alignItems: 'center', paddingHorizontal: 6, borderRadius: 20 },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 5,
    gap: 8,
  },
  pickerPill: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 217, 142, 0.26)',
    backgroundColor: sky.surface,
  },
  name: {
    ...getFontConfig(fontFamilies.headline, '800'),
    fontSize: 24,
    color: sky.ink,
    includeFontPadding: false,
    textAlign: 'center',
    flexShrink: 1,
  },
  meaning: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 14,
    color: sky.muted,
    marginTop: 4,
    textAlign: 'center',
  },
  steps: {
    width: pillWidth + 2 * stride,
    height: 6,
    marginTop: 10,
    direction: 'ltr',
  },
  step: {
    position: 'absolute',
    left: 0,
    width: dotWidth,
    height: 6,
    borderRadius: 4,
  },
  current: { width: pillWidth, backgroundColor: sky.accent },
  past: { backgroundColor: sky.muted },
  last: { left: pillWidth + 2 * stride - dotWidth, backgroundColor: sky.line },
  counter: { paddingTop: 7, alignSelf: 'center' },
  large: { paddingBottom: 16 },
  controls: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 510,
    paddingTop: 18,
    paddingBottom: 5,
    gap: 5,
  },
  modes: {
    borderWidth: 1,
    borderRadius: 26,
    padding: 4,
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  vertical: { flexDirection: 'column' },
  column: { flex: 1 },
  pill: { position: 'absolute', top: 4, bottom: 4, left: 4, borderRadius: 22 },
  mode: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    minHeight: 52,
    gap: 3,
    paddingHorizontal: 4,
    paddingVertical: 7,
  },
  modeText: {
    ...getFontConfig(fontFamilies.body, '700'),
    fontSize: 14,
    includeFontPadding: false,
    textAlign: 'center',
    flexShrink: 1,
  },
  noteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  modeNote: {
    ...getFontConfig(fontFamilies.body, '600'),
    fontSize: 11,
    includeFontPadding: false,
    textAlign: 'center',
    flexShrink: 1,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 6,
  },
  caption: {
    ...getFontConfig(fontFamilies.body, '600'),
    fontSize: 14,
    flexShrink: 1,
  },
  reset: {
    minHeight: 46,
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
});

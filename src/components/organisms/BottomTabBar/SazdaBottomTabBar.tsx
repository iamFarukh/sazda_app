import { memo, useCallback, useEffect } from 'react';
import {
  Platform,
  NativeModules,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import {
  CommonActions,
  getFocusedRouteNameFromRoute,
} from '@react-navigation/native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { GestureDetector } from 'react-native-gesture-handler';
import { LiquidGlassView } from '@sbaiahmed1/react-native-blur';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  interpolateColor,
  type SharedValue,
} from 'react-native-reanimated';
import {
  BookOpen,
  Compass,
  LayoutGrid,
  House,
  UserRound,
} from 'lucide-react-native';
import { sanctuary, useHomeDock } from '../../../screens/home/homeTheme';
import {
  controlsOpacity,
  useTasbeehDock,
} from '../TasbeehCounter/tasbeehFocus';
import { useHomeArrival } from '../../../navigation/HomeArrival';
import { useThemePalette } from '../../../theme/useThemePalette';
import { fontFamilies, getFontConfig } from '../../../theme/typography';
import { direction, useDockGesture } from './useDockGesture';
import { motion } from '../../../theme/motion';
import { getSurahReaderColors } from '../../../services/quran/surahReaderAppearance';
import { useMushafReaderStore } from '../../../store/mushafReaderStore';
import { useQuranProgressStore } from '../../../store/quranProgressStore';
import { hapticLight } from '../../../utils/appHaptics';
import type { MainTabParamList } from '../../../navigation/types';

const icons = {
  HomeTab: House,
  QuranTab: BookOpen,
  ToolsTab: LayoutGrid,
  QiblaTab: Compass,
  ProfileTab: UserRound,
} satisfies Record<keyof MainTabParamList, typeof House>;

// Keep all stacks at a stable height when switching to and from Home.
const dockHeight = 61;
const topGap = 7;
export function tabBarHeight(bottomInset: number) {
  return dockHeight + topGap + Math.max(10, bottomInset);
}

// The Android dock already sits over Home's graded paper underlay.
// Avoid capturing the full moving screen behind it on every frame.
const supportsGlass = Platform.OS === 'ios';
const palettes = {
  light: {
    tint: '#FFFFFF',
    border: '#FFFFFFDD',
    veil: '#FFFFFFA8',
    indicator: '#D9F1E8',
    active: '#00604B',
    inactive: '#50665F',
  },
  dark: {
    tint: '#122723',
    border: '#FFFFFF22',
    veil: '#122723BD',
    indicator: '#285246',
    active: '#B4FFE0',
    inactive: '#B6C9C3',
  },
};
// Static SVG strokes crossfade in native views. Rebuilding SVG paths and
// changing stroke props for every drag frame is considerably more work.
const TabIcon = memo(function DockGlyph({
  Icon,
  index,
  selected,
  lift,
  active,
  inactive,
  label,
}: {
  Icon: typeof House;
  index: number;
  selected: SharedValue<number>;
  lift: SharedValue<number>;
  active: string;
  inactive: string;
  label: string;
}) {
  const emphasis = useAnimatedStyle(() => {
    const amount = Math.max(0, 1 - Math.abs(selected.value - index));
    return {
      opacity: amount,
      transform: [{ scale: 1 + amount * lift.value * 0.12 }],
    };
  });
  const idle = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.abs(selected.value - index)),
  }));
  const caption = useAnimatedStyle(() => {
    const distance = Math.abs(selected.value - index);
    if (distance >= 1) return { color: inactive };
    if (distance === 0) return { color: active };
    return { color: interpolateColor(distance, [0, 1], [active, inactive]) };
  });
  return (
    <>
      <View>
        <Animated.View style={idle}>
          <Icon size={22} strokeWidth={1.85} color={inactive} />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, emphasis]}>
          <Icon size={22} strokeWidth={2.35} color={active} />
        </Animated.View>
      </View>
      <Animated.Text
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.3}
        style={[s.label, caption]}
      >
        {label}
      </Animated.Text>
    </>
  );
});

export function SazdaBottomTabBar({
  state,
  descriptors,
  navigation,
  insets,
}: BottomTabBarProps) {
  const { scheme, solar } = useThemePalette();
  // Only the reader can have a paper color independent of the app.
  const tab = state.routes[state.index];
  const quranRoute =
    tab.name === 'QuranTab' ? getFocusedRouteNameFromRoute(tab) : null;
  const reading = quranRoute === 'SurahReader' || quranRoute === 'Tafsir';
  const chapterPaper = useQuranProgressStore(st =>
    reading ? st.surahReaderTheme : null,
  );
  const pagePaper = useMushafReaderStore(st =>
    quranRoute === 'MushafReader' ? st.theme : null,
  );
  const paper = chapterPaper ?? pagePaper;
  const { night, quiet } = useHomeDock();
  const preview = tab.name === 'HomeTab' ? night : null;
  const dockScheme =
    preview != null
      ? preview
        ? 'dark'
        : 'light'
      : paper === 'sepia'
      ? 'light'
      : paper ?? scheme;
  const sun = !paper && preview == null ? solar?.home : null;
  const palette = sun
    ? {
        ...palettes[dockScheme],
        tint: sun.surface,
        indicator: sun.soft,
        active: sun.accent,
        inactive: sun.muted,
        border: sun.line,
        veil: sun.surface + 'B8',
      }
    : palettes[dockScheme];
  const tasbeeh = useTasbeehDock();
  const progress = tab.name === 'ToolsTab' ? tasbeeh.progress : null;
  const darkBar =
    dockScheme === 'dark' ||
    (tab.name === 'HomeTab' && quiet) ||
    (!!progress && tasbeeh.hidden);
  useEffect(() => {
    if (Platform.OS === 'android')
      NativeModules.SazdaSystemBars?.setDarkIcons(!darkBar);
  }, [darkBar]);
  const reduced = useReducedMotion();
  const tintMotion = !reduced && (!sun || solar?.fadePaper);
  const home = state.routes[state.index].name === 'HomeTab';
  const arrival = useHomeArrival(0.53, 1, 15);
  const hidden = (home && quiet) || (!!progress && tasbeeh.hidden);
  const count = state.routes.length;
  const longPress = useCallback(
    (index: number) => {
      navigation.emit({
        type: 'tabLongPress',
        target: state.routes[index].key,
      });
    },
    [navigation, state.routes],
  );
  function commit(index: number, crossed: boolean) {
    const route = state.routes[index];
    const current = navigation.getState();
    if (current.key !== state.key || current.routes[index]?.key !== route.key)
      return;
    const event = navigation.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true,
    });
    const latest = navigation.getState();
    if (event.defaultPrevented || latest.key !== state.key) {
      select(latest.index);
      return;
    }
    select(index);
    if (latest.index !== index) {
      if (!crossed) hapticLight();
      navigation.dispatch({
        ...CommonActions.navigate(route.name, latest.routes[index].params),
        target: state.key,
      });
    }
  }
  const { gesture, selected, lift, width, select } = useDockGesture(
    state.index,
    count,
    hidden,
    reduced,
    commit,
    longPress,
  );
  const slide = useAnimatedStyle(() => ({
    transform: [
      { translateX: (direction * selected.value * width.value) / count },
      { scaleX: 1 + 0.045 * lift.value },
      { scaleY: 1 - 0.045 * lift.value },
    ],
  }));
  const backdrop = useAnimatedStyle(() => ({
    opacity: 1 - controlsOpacity(progress?.value ?? 0),
  }));
  const retreat = useAnimatedStyle(() => {
    const opacity = controlsOpacity(progress?.value ?? 0);
    return { opacity, transform: [{ translateY: (1 - opacity) * 48 }] };
  });
  const glass = home && supportsGlass;
  const { tint } = palette;
  const backgroundColor = glass ? 'transparent' : tint;
  return (
    <Animated.View
      pointerEvents={hidden ? 'none' : 'box-none'}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'auto'}
      style={[
        s.host,
        home && arrival,
        paper
          ? { backgroundColor: getSurahReaderColors(paper).paper }
          : !home && sun
          ? { backgroundColor: sun.paper }
          : null,
        {
          height: tabBarHeight(insets.bottom),
          paddingHorizontal: Math.max(14, insets.left, insets.right),
        },
      ]}
    >
      {progress && (
        <Animated.View
          pointerEvents="none"
          style={[s.focusBackdrop, backdrop]}
        />
      )}
      <Animated.View
        style={[
          s.dock,
          progress ? retreat : { opacity: Number(!hidden) },
          tintMotion && !progress && dockTransition,
          {
            borderColor: palette.border,
            backgroundColor,
          },
        ]}
      >
        {glass && (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <LiquidGlassView
              glassType="regular"
              glassTintColor={tint}
              glassOpacity={0.3}
              isInteractive={false}
              reducedTransparencyFallbackColor={tint}
              style={s.glass}
            />
            <View
              style={[
                StyleSheet.absoluteFill,
                { backgroundColor: palette.veil },
              ]}
            />
          </View>
        )}
        <GestureDetector gesture={gesture}>
          <View
            collapsable={false}
            style={s.row}
            onLayout={event => {
              width.value = event.nativeEvent.layout.width;
            }}
          >
            <Animated.View
              pointerEvents="none"
              style={[
                s.indicator,
                {
                  width: `${100 / count}%`,
                  backgroundColor: palette.indicator,
                },
                sun && s.indicatorEdge,
                sun && { borderColor: sun.accent + '45' },
                tintMotion && colorTransition,
                slide,
              ]}
            />
            {state.routes.map((route, index) => {
              const focused = index === state.index;
              const Icon = icons[route.name as keyof MainTabParamList];
              const { options } = descriptors[route.key];
              const label = options.title ?? route.name;

              return (
                <Pressable
                  key={route.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: focused }}
                  accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
                  testID={options.tabBarButtonTestID}
                  onLongPress={event => {
                    if (!event?.nativeEvent?.touches) longPress(index);
                  }}
                  onPress={event => {
                    // Native touch is owned by the dock. Preserve non-touch
                    // activation from TalkBack, VoiceOver and keyboards.
                    if (!event?.nativeEvent?.touches) commit(index, false);
                  }}
                  style={s.tab}
                >
                  <TabIcon
                    Icon={Icon}
                    index={index}
                    selected={selected}
                    lift={lift}
                    active={palette.active}
                    inactive={palette.inactive}
                    label={label}
                  />
                </Pressable>
              );
            })}
          </View>
        </GestureDetector>
      </Animated.View>
    </Animated.View>
  );
}
const dockTransition = {
  transitionProperty: [
    'opacity' as const,
    'backgroundColor' as const,
    'borderColor' as const,
  ],
  transitionDuration: motion.tab,
};
const colorTransition = {
  transitionProperty: 'backgroundColor' as const,
  transitionDuration: motion.tab,
};
const s = StyleSheet.create({
  focusBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: sanctuary.paper,
  },
  host: {
    paddingTop: topGap,
    alignItems: 'center',
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  glass: { ...StyleSheet.absoluteFill, borderRadius: 40 },
  dock: {
    width: '100%',
    maxWidth: 560,
    height: dockHeight,
    overflow: 'hidden',
    borderRadius: 40,
    borderWidth: 1,
    padding: 4,
    ...Platform.select({
      android: { elevation: 5, shadowColor: '#143E31' },
      default: { boxShadow: '0 4px 22px rgba(3,36,28,0.17)' },
    }),
  },
  row: { flexDirection: 'row', flex: 1 },
  indicatorEdge: { borderWidth: 1 },
  indicator: {
    position: 'absolute',
    start: 0,
    top: 0,
    bottom: 0,
    borderRadius: 34,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 6,
  },
  label: { ...getFontConfig(fontFamilies.body, '700'), fontSize: 11 },
});

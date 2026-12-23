import { memo, useLayoutEffect } from 'react';
import {
  I18nManager,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  CommonActions,
  getFocusedRouteNameFromRoute,
} from '@react-navigation/native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { LiquidGlassView } from '@sbaiahmed1/react-native-blur';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import {
  BookOpen,
  Compass,
  LayoutGrid,
  House,
  UserRound,
} from 'lucide-react-native';
import { useHomeDock } from '../../../screens/home/homeTheme';
import { useHomeArrival } from '../../../navigation/HomeArrival';
import { useThemePalette } from '../../../theme/useThemePalette';
import { fontFamilies, getFontConfig } from '../../../theme/typography';
import { getSurahReaderColors } from '../../../services/quran/surahReaderAppearance';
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
const direction = I18nManager.isRTL ? -1 : 1;

const TabIcon = memo(function DockGlyph({
  Icon,
  color,
  focused,
}: {
  Icon: typeof House;
  color: string;
  focused: boolean;
}) {
  return <Icon size={22} strokeWidth={focused ? 2.35 : 1.85} color={color} />;
});

export function SazdaBottomTabBar({
  state,
  descriptors,
  navigation,
  insets,
}: BottomTabBarProps) {
  const { scheme } = useThemePalette();
  // Only the reader can have a paper color independent of the app.
  const tab = state.routes[state.index];
  const reading =
    tab.name === 'QuranTab' &&
    getFocusedRouteNameFromRoute(tab) === 'SurahReader';
  const paper = useQuranProgressStore(st =>
    reading ? st.surahReaderTheme ?? scheme : null,
  );
  const { night, quiet } = useHomeDock();
  const palette =
    palettes[
      tab.name === 'HomeTab' && night
        ? 'dark'
        : paper === 'sepia'
        ? 'light'
        : paper ?? scheme
    ];
  const reduced = useReducedMotion();
  const home = state.routes[state.index].name === 'HomeTab';
  const arrival = useHomeArrival(0.53, 1, 15);
  const selected = useSharedValue(state.index);
  const width = useSharedValue(0);
  const count = state.routes.length;
  useLayoutEffect(() => {
    selected.value = reduced
      ? state.index
      : withTiming(state.index, {
          duration: 215,
          easing: Easing.out(Easing.cubic),
        });
  }, [reduced, selected, state.index]);
  const slide = useAnimatedStyle(() => ({
    transform: [
      { translateX: (direction * selected.value * width.value) / count },
    ],
  }));
  const hidden = home && quiet;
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
        paper && { backgroundColor: getSurahReaderColors(paper).paper },
        {
          height: tabBarHeight(insets.bottom),
          paddingHorizontal: Math.max(14, insets.left, insets.right),
        },
      ]}
    >
      <Animated.View
        style={[
          s.dock,
          { opacity: Number(!hidden) },
          !reduced && dockTransition,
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
        <View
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
              slide,
            ]}
          />
          {state.routes.map((route, index) => {
            const focused = index === state.index;
            const Icon = icons[route.name as keyof MainTabParamList];
            const { options } = descriptors[route.key];
            const label = options.title ?? route.name;
            const color = focused ? palette.active : palette.inactive;
            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
                testID={options.tabBarButtonTestID}
                onLongPress={() =>
                  navigation.emit({ type: 'tabLongPress', target: route.key })
                }
                onPress={() => {
                  const event = navigation.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (!focused && !event.defaultPrevented) {
                    hapticLight();
                    navigation.dispatch({
                      ...CommonActions.navigate(route.name, route.params),
                      target: state.key,
                    });
                  }
                }}
                style={({ pressed }) => [s.tab, pressed && s.pressed]}
              >
                <TabIcon Icon={Icon} color={color} focused={focused} />
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  maxFontSizeMultiplier={1.3}
                  style={[s.label, { color }]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Animated.View>
    </Animated.View>
  );
}
const dockTransition = {
  transitionProperty: ['opacity' as const, 'backgroundColor' as const],
  transitionDuration: 230,
};
const s = StyleSheet.create({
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
  pressed: { opacity: 0.62 },
});

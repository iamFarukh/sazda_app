import { PrepareTabs } from './PrepareTabs';
import { useMemo } from 'react';
import { Easing, Platform } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSignedInCloudSync } from '../hooks/useSignedInCloudSync';
import { PrayerReminderAppStateSync } from '../components/organisms/PrayerReminderAppStateSync';
import { WelcomeContextNotificationScheduler } from '../components/organisms/WelcomeContextNotificationScheduler';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { QiblaStackNavigator } from './QiblaStackNavigator';
import { HomeStackNavigator } from './HomeStackNavigator';
import { ProfileStackNavigator } from './ProfileStackNavigator';
import { QuranStackNavigator } from './QuranStackNavigator';
import { ToolsStackNavigator } from './ToolsStackNavigator';
import type { MainTabParamList } from './types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  SazdaBottomTabBar,
  tabBarHeight,
} from '../components/organisms/BottomTabBar/SazdaBottomTabBar';
import type {
  BottomTabBarProps,
  BottomTabNavigationOptions,
} from '@react-navigation/bottom-tabs';
import { useThemePalette } from '../theme/useThemePalette';
import { motion } from '../theme/motion';
const Tab = createBottomTabNavigator<MainTabParamList>();

// Android scenes stay in route order, so only the upper scene of the pair
// fades: it covers the lower one arriving or uncovers it leaving. The lower
// scene stays opaque, so a dark Home and the ivory Quran never dim together
// or show overlapping layers through each other.
const coverFade: Pick<
  BottomTabNavigationOptions,
  'animation' | 'transitionSpec' | 'sceneStyleInterpolator'
> = {
  animation: 'fade',
  transitionSpec: {
    animation: 'timing',
    config: { duration: motion.tab, easing: Easing.bezier(...motion.soft) },
  },
  sceneStyleInterpolator: ({ current }) => ({
    sceneStyle: {
      opacity: current.progress.interpolate({
        inputRange: [-1, 0, 1],
        outputRange: [1, 1, 0],
      }),
    },
  }),
};
const instant = { animation: 'none' } as const;

const renderTabBar = (props: BottomTabBarProps) => (
  <>
    <SazdaBottomTabBar {...props} />
    <PrepareTabs {...props} />
  </>
);
export function AppTabs() {
  useSignedInCloudSync();
  const { bottom } = useSafeAreaInsets();
  const height = tabBarHeight(bottom);
  const { colors: c } = useThemePalette();
  const reduced = useReducedMotion();
  const transition =
    Platform.OS === 'android' && !reduced ? coverFade : instant;
  // Stable option objects let React Navigation reuse tab descriptors.
  const styles = useMemo(
    () => ({
      tabBar: { height, position: 'absolute' as const },
      home: { backgroundColor: c.surface, paddingBottom: 0 },
      other: { backgroundColor: c.surface, paddingBottom: height },
    }),
    [c.surface, height],
  );

  return (
    <>
      <PrayerReminderAppStateSync />
      <WelcomeContextNotificationScheduler />
      <Tab.Navigator
        backBehavior="history"
        tabBar={renderTabBar}
        // Android keeps visited tabs mounted and laid out. The patched
        // bottom-tabs hides inactive scenes with opacity, avoiding its zIndex
        // swap and display: 'none' fallback, which reattach or re-lay out a
        // whole tab on every switch.
        detachInactiveScreens={Platform.OS !== 'android'}
        screenOptions={({ route }) => ({
          headerShown: false,
          freezeOnBlur: Platform.OS !== 'android',
          ...transition,
          tabBarStyle: styles.tabBar,
          sceneStyle: route.name === 'HomeTab' ? styles.home : styles.other,
        })}
      >
        <Tab.Screen
          name="HomeTab"
          component={HomeStackNavigator}
          options={{ title: 'Home' }}
        />
        <Tab.Screen
          name="QuranTab"
          component={QuranStackNavigator}
          options={{ title: 'Quran' }}
        />
        <Tab.Screen
          name="ToolsTab"
          component={ToolsStackNavigator}
          options={{ title: 'Tools' }}
        />
        <Tab.Screen
          name="QiblaTab"
          component={QiblaStackNavigator}
          options={{ title: 'Qibla' }}
        />
        <Tab.Screen
          name="ProfileTab"
          component={ProfileStackNavigator}
          options={{ title: 'Profile' }}
        />
      </Tab.Navigator>
    </>
  );
}

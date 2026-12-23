import { useMemo } from 'react';
import { Platform } from 'react-native';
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
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useThemePalette } from '../theme/useThemePalette';
const Tab = createBottomTabNavigator<MainTabParamList>();

const renderTabBar = (props: BottomTabBarProps) => (
  <SazdaBottomTabBar {...props} />
);
export function AppTabs() {
  useSignedInCloudSync();
  const { bottom } = useSafeAreaInsets();
  const height = tabBarHeight(bottom);
  const { colors: c } = useThemePalette();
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
        tabBar={renderTabBar}
        // Android keeps visited tabs mounted and laid out. The patched
        // bottom-tabs hides inactive scenes with opacity, avoiding its zIndex
        // swap and display: 'none' fallback, which reattach or re-lay out a
        // whole tab on every switch.
        detachInactiveScreens={Platform.OS !== 'android'}
        screenOptions={({ route }) => ({
          headerShown: false,
          freezeOnBlur: Platform.OS !== 'android',
          // Explicit instant scene transition (library default is already 'none').
          animation: 'none',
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

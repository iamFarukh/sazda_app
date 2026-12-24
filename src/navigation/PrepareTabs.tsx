import { startTransition, useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { isLowRamDevice } from 'react-native-device-info';
import { CommonActions } from '@react-navigation/native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useAppStore } from '../store/appStore';
import type { MainTabParamList } from './types';

const order: (keyof MainTabParamList)[] = [
  'QuranTab',
  'ToolsTab',
  'ProfileTab',
  'QiblaTab',
];

// Android keeps visited tabs attached. Prepare one unvisited root per idle
// interval while Home is visible. Don't navigate, replace nested params,
// or start the next render until the previous preload has committed.
export function PrepareTabs({ navigation, state }: BottomTabBarProps) {
  const splash = useAppStore(s => s.showSplash || !!s.onboardingExit);
  const active = state.routes[state.index];
  const home = active.name === 'HomeTab' && !active.state?.index && !splash;
  const next = order.find(name => {
    const route = state.routes.find(r => r.name === name);
    return (
      route &&
      !route.state &&
      !route.params &&
      !state.preloadedRouteKeys.includes(route.key)
    );
  });
  useEffect(() => {
    // On low-RAM Android devices leave unvisited stacks lazy. Visited
    // stacks retain their positions and back history on every device.
    if (Platform.OS !== 'android' || !next || !home || isLowRamDevice()) return;
    let timer: ReturnType<typeof setTimeout>;
    let idle: number | undefined;
    function cancel() {
      clearTimeout(timer);
      if (idle !== undefined) cancelIdleCallback(idle);
    }
    function schedule() {
      cancel();
      if (AppState.currentState !== 'active' || !next) return;
      const name = next;
      // Leave the initial Home paint and the first gesture after resume free.
      timer = setTimeout(
        () => {
          idle = requestIdleCallback(() => {
            const current = navigation.getState();
            const route = current.routes.find(r => r.name === name);
            const focused = current.routes[current.index];
            if (
              AppState.currentState !== 'active' ||
              current.key !== state.key ||
              focused.name !== 'HomeTab' ||
              focused.state?.index ||
              !route ||
              route.state ||
              route.params ||
              state.preloadedRouteKeys.includes(route.key)
            )
              return;
            startTransition(() => {
              navigation.dispatch({
                ...CommonActions.preload(name),
                target: state.key,
              });
            });
          });
        },
        name === 'QuranTab' ? 180 : 400,
      );
    }
    const sub = AppState.addEventListener('change', schedule);
    schedule();
    return () => {
      cancel();
      sub.remove();
    };
  }, [home, navigation, next, state]);
  return null;
}

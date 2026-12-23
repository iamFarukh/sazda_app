import {
  useRef,
  useEffect,
  useCallback,
  useLayoutEffect,
  useState,
} from 'react';
import BootSplash from 'react-native-bootsplash';
import { Platform, ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import {
  NavigationContainer,
  NavigationIndependentTree,
} from '@react-navigation/native';
import { selectAppUnlocked, useAuthStore } from '../store/authStore';
import { selectShowOnboarding, useAppStore } from '../store/appStore';
import { AuthStackNavigator } from './AuthStackNavigator';
import { AppTabs } from './AppTabs';
import { HomeArrival } from './HomeArrival';
import { OnboardingScreen } from '../screens/onboarding/OnboardingScreen';
import { phase } from '../screens/onboarding/journeyMotion';
import { sanctuary } from '../screens/home/homeTheme';
import { useAppNavigationTheme } from './useAppNavigationTheme';
import { navigationRef } from './navigationRef';

function Session() {
  const sessionKey = useAuthStore(s => s.firebaseUser?.uid ?? 'guest');
  const unlocked = useAuthStore(selectAppUnlocked);
  const reduced = useReducedMotion();
  const theme = useAppNavigationTheme();
  const [retainLogin, setRetainLogin] = useState(!unlocked);
  const clock = useSharedValue(unlocked ? 1 : 0);
  // Android recreates the native launch dialog on a font-size change even
  // when the JS session already completed the splash.
  useEffect(() => {
    const { showSplash, onboardingExit } = useAppStore.getState();
    if (Platform.OS === 'android' && !showSplash && !onboardingExit) {
      BootSplash.hide({ fade: false }).catch(() => {});
    }
  }, []);
  const started = useRef(false);
  const dismiss = useCallback(() => {
    if (selectAppUnlocked(useAuthStore.getState())) setRetainLogin(false);
  }, []);
  useLayoutEffect(() => {
    if (!unlocked) {
      started.current = false;
      clock.value = 0;
      setRetainLogin(true);
    } else if (reduced) {
      clock.value = 1;
      setRetainLogin(false);
    }
    return () => cancelAnimation(clock);
  }, [unlocked, reduced, clock]);

  const arriving = unlocked && retainLogin && !reduced;
  const start = useCallback(() => {
    // A resize or a second layout during the reveal must not restart it.
    if (started.current) return;
    started.current = true;
    clock.value = withTiming(
      1,
      { duration: 1020, easing: Easing.linear },
      done => {
        if (done) scheduleOnRN(dismiss);
      },
    );
  }, [clock, dismiss]);
  const touch = useAnimatedStyle(() => ({
    pointerEvents: clock.value < 0.61 ? ('none' as const) : ('auto' as const),
  }));
  const fade = useAnimatedStyle(() => ({
    opacity: 1 - phase(clock.value, 0, 0.49),
  }));
  return (
    <HomeArrival.Provider value={reduced ? null : clock}>
      {unlocked && (
        <Animated.View
          style={[styles.fill, arriving && touch]}
          onLayout={arriving ? start : undefined}
        >
          <AppTabs key={sessionKey} />
        </Animated.View>
      )}
      {/* A native stack is detached immediately on unmount, even inside an
          exiting view. Keep its actual last frame alive through the dissolve. */}
      {(!unlocked || arriving) && (
        <Animated.View
          style={[styles.signIn, fade]}
          renderToHardwareTextureAndroid={arriving}
          needsOffscreenAlphaCompositing={arriving}
          pointerEvents={unlocked ? 'none' : 'auto'}
          accessibilityElementsHidden={unlocked}
          importantForAccessibility={unlocked ? 'no-hide-descendants' : 'auto'}
        >
          <NavigationIndependentTree>
            <NavigationContainer theme={theme}>
              <AuthStackNavigator />
            </NavigationContainer>
          </NavigationIndependentTree>
        </Animated.View>
      )}
    </HomeArrival.Provider>
  );
}

export function RootNavigator() {
  const authReady = useAuthStore(s => s.authReady);
  const showOnboarding = useAppStore(selectShowOnboarding);
  const revealing = useAppStore(s => s.onboardingExit !== null);
  const theme = useAppNavigationTheme();

  return (
    <NavigationContainer theme={theme} ref={navigationRef}>
      {(!showOnboarding || revealing) && (
        <View
          style={styles.fill}
          pointerEvents={showOnboarding ? 'none' : 'auto'}
          accessibilityElementsHidden={showOnboarding}
          importantForAccessibility={
            showOnboarding ? 'no-hide-descendants' : 'auto'
          }
        >
          {authReady ? (
            <Session />
          ) : (
            <ActivityIndicator
              style={styles.fill}
              size="large"
              color={sanctuary.accent}
            />
          )}
        </View>
      )}
      {showOnboarding && <OnboardingScreen />}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: sanctuary.paper },
  signIn: { ...StyleSheet.absoluteFill, backgroundColor: sanctuary.paper },
});

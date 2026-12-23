import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import { GoogleGLogo } from '../../components/atoms/GoogleGLogo';
import { getFirebaseAuth } from '../../services/firebase/client';
import type { AuthStackParamList } from '../../navigation/types';
import {
  isFirebaseConfigured,
  isGoogleSignInConfigured,
} from '../../config/firebasePublic';
import { useAuthStore } from '../../store/authStore';
import { useAppStore } from '../../store/appStore';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import { MotionPressable } from '../../components/atoms/MotionPressable';
import { phase, loginLayout } from '../onboarding/journeyMotion';
import { ReplayOnboardingButton } from '../onboarding/ReplayOnboardingButton';
import { LoginNight, night } from './LoginNight';

function useArrival(time: SharedValue<number>, start: number) {
  return useAnimatedStyle(() => {
    const t = phase(time.value, start, start + 0.36);
    return { opacity: t, transform: [{ translateY: (1 - t) * 14 }] };
  });
}

export function SignInScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<AuthStackParamList, 'SignIn'>>();
  const signInAsGuest = useAuthStore(s => s.signInAsGuest);
  const signInWithGoogle = useAuthStore(s => s.signInWithGoogle);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const insets = useSafeAreaInsets();
  const { height, fontScale } = useWindowDimensions();
  const { markY, compact, smallBrand, sceneHeight } = loginLayout(
    height,
    insets.top,
    fontScale,
  );
  const reduced = useReducedMotion();
  // Capture the entry once. Clearing the onboarding overlay must never restart it.
  const [fromTour] = useState(
    () => useAppStore.getState().onboardingExit === 'finish',
  );
  const time = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) {
      time.value = 1;
      return;
    }
    // The moon lands as the 1.28 s onboarding reveal begins uncovering the sky.
    time.value = withDelay(
      fromTour ? 680 : 0,
      withTiming(1, {
        duration: fromTour ? 1220 : 880,
        easing: Easing.linear,
      }),
    );
    return () => cancelAnimation(time);
  }, [fromTour, reduced, time]);
  const greeting = useArrival(time, fromTour ? 0.23 : 0);
  const primary = useArrival(time, fromTour ? 0.32 : 0.08);
  const secondary = useArrival(time, fromTour ? 0.39 : 0.15);
  const replay = useArrival(time, fromTour ? 0.46 : 0.22);
  const onGoogle = async () => {
    if (pending.current) return;
    setError(null);
    if (!isFirebaseConfigured() || !isGoogleSignInConfigured()) {
      setError('Google sign-in is unavailable in this build.');
      return;
    }
    pending.current = true;
    setBusy(true);
    try {
      const r = await signInWithGoogle();
      if (!r.ok) {
        setError(r.message);
        return;
      }
      const auth = getFirebaseAuth();
      const dn = auth.currentUser?.displayName?.trim() || 'Friend';
      const first = dn.split(/\s+/)[0] ?? 'Friend';
      navigation.navigate('SignInSuccess', { displayName: first });
    } catch {
      setError('Something went wrong. Try again.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ marginBottom: insets.bottom }}
        contentContainerStyle={s.content}
        bounces={false}
      >
        <LoginNight
          compact={smallBrand}
          height={sceneHeight}
          markY={markY}
          time={time}
        />
        <View
          style={[
            s.panel,
            {
              paddingHorizontal:
                (compact ? 20 : 26) + Math.max(insets.left, insets.right),
            },
          ]}
        >
          <Animated.View style={[s.copy, greeting]}>
            <Text
              accessibilityRole="header"
              style={[s.heading, compact && s.compactHeading]}
            >
              As-salamu alaykum
            </Text>
            <Text style={[s.body, compact && s.compactBody]}>
              Sign in to sync your Quran bookmarks and prayer history across
              devices.
            </Text>
          </Animated.View>
          <View style={[s.actions, compact && s.compactActions]}>
            <Animated.View style={primary}>
              <MotionPressable
                disabled={busy}
                onPress={onGoogle}
                accessibilityLabel={
                  busy ? 'Signing in with Google' : 'Sign in with Google'
                }
                accessibilityState={{ busy, disabled: busy }}
                style={[s.button, compact && s.compactButton, s.google]}
              >
                {busy ? (
                  <ActivityIndicator color={night} />
                ) : (
                  <GoogleGLogo size={23} />
                )}
                <Text style={[s.label, s.googleLabel]}>
                  {busy ? 'Signing in…' : 'Sign in with Google'}
                </Text>
              </MotionPressable>
            </Animated.View>
            {error && (
              <Animated.Text
                entering={reduced ? undefined : FadeIn.duration(180)}
                accessibilityLiveRegion="polite"
                accessibilityRole="alert"
                style={s.error}
              >
                {error}
              </Animated.Text>
            )}
            {__DEV__ && (
              <Animated.View style={secondary}>
                <MotionPressable
                  onPress={signInAsGuest}
                  disabled={busy}
                  accessibilityState={{ disabled: busy }}
                  style={[
                    s.button,
                    compact && s.compactButton,
                    s.guest,
                    busy && s.disabled,
                  ]}
                  accessibilityLabel="Continue as guest"
                >
                  <Text style={s.label}>Continue as guest</Text>
                </MotionPressable>
              </Animated.View>
            )}
          </View>
        </View>
        <Animated.View style={[s.footer, replay, busy && s.disabled]}>
          <ReplayOnboardingButton color="#A6C5BB" disabled={busy} />
        </Animated.View>
      </ScrollView>
      <View
        pointerEvents="none"
        style={[s.statusShade, { height: insets.top + 8 }]}
      />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: night },
  content: { flexGrow: 1, alignItems: 'center', paddingBottom: 10 },
  statusShade: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundImage:
      'linear-gradient(to bottom, #05212B 0%, #05212BC9 50%, #05212B00 100%)',
  },
  panel: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 486,
    justifyContent: 'center',
    paddingBottom: 14,
  },
  copy: { alignItems: 'center', gap: 8 },
  heading: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    fontSize: 38,
    lineHeight: 52,
    letterSpacing: -0.9,
    textAlign: 'center',
    includeFontPadding: false,
    color: '#FFF1D3',
  },
  compactBody: { fontSize: 14, lineHeight: 20 },
  compactHeading: { fontSize: 32, lineHeight: 42 },
  body: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
    color: '#C1D6CE',
    maxWidth: 320,
  },
  actions: { marginTop: 30, gap: 13 },
  compactActions: { marginTop: 16, gap: 10 },
  compactButton: { minHeight: 50, paddingVertical: 12, paddingHorizontal: 14 },
  disabled: { opacity: 0.5 },
  button: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    minHeight: 58,
    flexDirection: 'row',
    gap: 12,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  google: { backgroundColor: '#FFFFFF' },
  guest: {
    backgroundColor: '#FFFFFF07',
    borderWidth: 1,
    borderColor: '#5C8077',
  },
  label: {
    ...getFontConfig(fontFamilies.body, '700'),
    fontSize: 16,
    textAlign: 'center',
    color: '#F6FAF4',
    flexShrink: 1,
  },
  googleLabel: { color: '#173632' },
  footer: { alignItems: 'center', marginTop: 4 },
  error: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    color: '#FFD399',
  },
});

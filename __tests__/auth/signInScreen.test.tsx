import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { SignInScreen } from '../../src/screens/auth/SignInScreen';
import { useAppStore } from '../../src/store/appStore';

const mockGoogle = jest.fn();
const mockGuest = jest.fn();
const mockNavigate = jest.fn();
const mockDelay = jest.fn();
let mockReduced = false;
let mockConfigured = true;
jest.mock('../../src/store/authStore', () => ({
  useAuthStore: (select: Function) =>
    select({ signInAsGuest: mockGuest, signInWithGoogle: mockGoogle }),
}));
jest.mock('../../src/config/firebasePublic', () => ({
  isFirebaseConfigured: () => mockConfigured,
  isGoogleSignInConfigured: () => mockConfigured,
}));
jest.mock('../../src/services/firebase/client', () => ({
  getFirebaseAuth: () => ({ currentUser: { displayName: 'Sara Ali' } }),
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 40, bottom: 24, left: 0, right: 0 }),
}));
jest.mock('react-native-bootsplash', () => ({ hide: jest.fn(async () => {}) }));
jest.mock('../../src/screens/auth/LoginNight', () => ({
  LoginNight: () => null,
  night: '#052629',
}));
jest.mock('../../src/components/atoms/MotionPressable', () => ({
  MotionPressable: 'Button',
}));
jest.mock('../../src/components/atoms/GoogleGLogo', () => ({
  GoogleGLogo: () => null,
}));
jest.mock('lucide-react-native', () => ({ RotateCcw: () => null }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: 'AnimatedView', Text: 'AnimatedText' },
  useSharedValue: (value: number) => require('react').useRef({ value }).current,
  useAnimatedStyle: () => ({}),
  useReducedMotion: () => mockReduced,
  withDelay: (delay: number, value: number) => {
    mockDelay(delay);
    return value;
  },
  withTiming: (value: number) => value,
  cancelAnimation: jest.fn(),
  FadeIn: { duration: () => undefined },
  Easing: { linear: undefined },
}));

let tree: ReactTestRenderer;
const button = (label: string) =>
  tree.root.findByProps({ accessibilityLabel: label });
function render() {
  act(() => {
    tree = create(<SignInScreen />);
  });
}
beforeEach(() => {
  jest.clearAllMocks();
  mockConfigured = true;
  mockReduced = false;
  useAppStore.setState(useAppStore.getInitialState());
});
afterEach(() => act(() => tree.unmount()));

it('plays the entrance only once when the crescent lands', () => {
  useAppStore.getState().beginOnboardingExit('finish');
  render();
  expect(mockDelay).toHaveBeenCalledWith(680);
  act(() => {
    useAppStore.getState().completeOnboarding();
    tree.update(<SignInScreen />);
  });
  expect(mockDelay).toHaveBeenCalledTimes(1);
});

it('shows the controls immediately with reduced motion and retains guest and replay actions', () => {
  mockReduced = true;
  render();
  expect(mockDelay).not.toHaveBeenCalled();
  act(() => button('Continue as guest').props.onPress());
  expect(mockGuest).toHaveBeenCalledTimes(1);
  act(() => button('Replay onboarding').props.onPress());
  expect(useAppStore.getState().replayingOnboarding).toBe(true);
});

it('prevents concurrent requests and preserves the sign-in success route', async () => {
  let resolve!: (value: { ok: boolean }) => void;
  mockGoogle.mockReturnValueOnce(
    new Promise(done => {
      resolve = done;
    }),
  );
  render();
  const signIn = button('Sign in with Google').props.onPress;
  act(() => {
    signIn();
    signIn();
  });
  expect(mockGoogle).toHaveBeenCalledTimes(1);
  expect(button('Signing in with Google').props.disabled).toBe(true);
  expect(button('Continue as guest').props.disabled).toBe(true);
  expect(button('Replay onboarding').props.disabled).toBe(true);
  await act(async () => {
    resolve({ ok: true });
  });
  expect(mockNavigate).toHaveBeenCalledWith('SignInSuccess', {
    displayName: 'Sara',
  });
});

it('reports an unavailable provider inline without starting a native request', async () => {
  mockConfigured = false;
  render();
  await act(async () => button('Sign in with Google').props.onPress());
  expect(mockGoogle).not.toHaveBeenCalled();
  expect(
    tree.root.findByProps({ accessibilityRole: 'alert' }).props.children,
  ).toMatch(/unavailable/);
});

it('keeps guest access available after cancellation', async () => {
  mockGoogle.mockResolvedValueOnce({
    ok: false,
    message: 'Sign-in was cancelled.',
  });
  render();
  await act(async () => button('Sign in with Google').props.onPress());
  expect(
    tree.root.findByProps({ accessibilityRole: 'alert' }).props.children,
  ).toMatch(/cancelled/);
  expect(button('Continue as guest').props.disabled).toBe(false);
  expect(mockNavigate).not.toHaveBeenCalled();
});

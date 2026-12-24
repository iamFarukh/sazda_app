import React from 'react';
import { AppState, Platform, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Camera } from 'react-native-vision-camera';
import { QiblaARScreen } from '../../src/screens/tools/QiblaARScreen';

const mockBack = jest.fn();
jest.mock('react-native-vision-camera', () => ({
  Camera: {
    getCameraPermissionStatus: jest.fn(),
    requestCameraPermission: jest.fn(),
  },
  useCameraDevice: () => undefined,
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: 'SafeAreaView',
}));
jest.mock('lucide-react-native', () => ({
  Camera: 'CameraIcon',
  ArrowLeft: 'ArrowLeft',
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ goBack: mockBack }),
  useIsFocused: () => true,
}));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: 'AnimatedView' },
  useSharedValue: (value: number) => require('react').useRef({ value }).current,
  useAnimatedStyle: () => ({}),
  withSpring: (value: number) => value,
  useAnimatedSensor: () => ({}),
  SensorType: { GRAVITY: 0 },
}));
jest.mock('../../src/screens/tools/QiblaDial', () => ({}));
jest.mock('../../src/hooks/useQiblaDirection', () => ({
  useQiblaDirection: jest.fn(),
}));
jest.mock('../../src/hooks/usePrayerTimesHome', () => ({
  usePrayerLocation: () => ({ coords: { lat: 1, lon: 2 } }),
}));
jest.mock('../../src/screens/home/homeTheme', () => ({ sanctuary: {} }));

const platform = Platform.OS;
const previousState = AppState.currentState;
let tree: ReactTestRenderer;
const labels = () =>
  tree.root.findAllByType(Text).map(node => node.props.children);
const buttons = () =>
  tree.root.findAll(
    node =>
      node.props.accessibilityRole === 'button' &&
      typeof node.props.onPress === 'function',
  );

beforeEach(() => {
  jest.useFakeTimers();
  Object.defineProperty(Platform, 'OS', {
    configurable: true,
    value: 'android',
  });
  AppState.currentState = 'active';
});

afterEach(() => {
  act(() => tree?.unmount());
  jest.useRealTimers();
  Object.defineProperty(Platform, 'OS', {
    configurable: true,
    value: platform,
  });
  AppState.currentState = previousState;
  jest.clearAllMocks();
});

test('Android camera denial stops and offers settings and a working exit', async () => {
  jest.mocked(Camera.getCameraPermissionStatus).mockReturnValue('denied');
  jest.mocked(Camera.requestCameraPermission).mockResolvedValue('denied');
  act(() => {
    tree = create(<QiblaARScreen />);
  });
  expect(Camera.requestCameraPermission).not.toHaveBeenCalled();
  expect(labels()).toContain('Allow camera access');
  await act(async () => {
    await buttons()[0].props.onPress();
  });
  expect(labels()).toContain('Open settings');
  expect(labels()).toContain('Back to Qibla Finder');
  act(() => {
    jest.advanceTimersByTime(10000);
  });
  expect(Camera.requestCameraPermission).toHaveBeenCalledTimes(1);
  act(() => {
    buttons()[1].props.onPress();
  });
  expect(mockBack).toHaveBeenCalledTimes(1);
});

test('absent camera times out, offers retry, and always lets you go back', () => {
  jest.mocked(Camera.getCameraPermissionStatus).mockReturnValue('granted');
  act(() => {
    tree = create(<QiblaARScreen />);
  });
  expect(labels()).toContain('Starting the rear camera…');
  expect(labels()).toContain('Back to Qibla Finder');
  act(() => {
    jest.advanceTimersByTime(4000);
  });
  expect(labels()).toContain('Try again');
  expect(labels()).toContain('Back to Qibla Finder');
  act(() => {
    buttons()[0].props.onPress();
  });
  expect(labels()).toContain('Starting the rear camera…');
  expect(Camera.requestCameraPermission).not.toHaveBeenCalled();
});

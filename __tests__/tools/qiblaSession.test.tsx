import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { AppState, DeviceEventEmitter, NativeModules } from 'react-native';
import { useQiblaDirection } from '../../src/hooks/useQiblaDirection';
import { hapticSuccess } from '../../src/utils/appHaptics';
import type { Guidance } from '../../src/utils/qiblaGuidance';

jest.mock('react-native', () => ({
  AppState: { currentState: 'active', addEventListener: jest.fn() },
  NativeModules: {
    QiblaCompass: {
      startTracking: jest.fn().mockResolvedValue(true),
      stop: jest.fn(),
    },
  },
  DeviceEventEmitter: { addListener: jest.fn(), emit: jest.fn() },
}));
jest.mock('react-native-reanimated', () => ({
  useSharedValue: (value: number) => require('react').useRef({ value }).current,
  useReducedMotion: () => true,
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (callback: () => () => void) =>
    require('react').useEffect(callback, [callback]),
}));
jest.mock('../../src/utils/appHaptics', () => ({ hapticSuccess: jest.fn() }));

let status: Guidance;
function Probe({ camera = false }: { camera?: boolean }) {
  status = useQiblaDirection(28, 77, 267, camera).direction.status;
  return null;
}

test('ignores stale sessions, confirms once and stops tracking on background or exit', () => {
  jest.useFakeTimers();
  let tree: ReactTestRenderer;
  let change: (state: string) => void;
  (AppState.addEventListener as jest.Mock).mockImplementation((_, cb) => {
    change = cb;
    return { remove: jest.fn() };
  });
  const bus = new (require('events').EventEmitter)();
  (DeviceEventEmitter.addListener as jest.Mock).mockImplementation(
    (event, callback) => {
      bus.on(event, callback);
      return { remove: () => bus.off(event, callback) };
    },
  );
  const native = NativeModules.QiblaCompass;
  const sample = (session: number, time: number, heading = 267) =>
    act(() => {
      bus.emit('SazdaQiblaHeading', { session, heading, time, quality: 0 });
    });
  act(() => {
    tree = create(<Probe />);
  });
  const dial = native.startTracking.mock.calls[0][0];
  expect(native.startTracking).toHaveBeenCalledWith(dial, 28, 77, false);
  sample(dial, 0);
  sample(dial, 320);
  sample(dial, 500);
  expect(status).toBe('aligned');
  expect(hapticSuccess).toHaveBeenCalledTimes(1);
  act(() => tree.update(<Probe camera />));
  expect(native.stop).toHaveBeenCalledWith(dial);
  const camera = native.startTracking.mock.calls[1][0];
  expect(native.startTracking).toHaveBeenCalledWith(camera, 28, 77, true);
  sample(dial, 800);
  expect(status).toBe('starting');
  sample(camera, 900, 237);
  sample(camera, 800, 267);
  expect(status).toBe('right');
  act(() => {
    jest.advanceTimersByTime(1700);
  });
  expect(status).toBe('unavailable');
  act(() => change('background'));
  expect(native.stop).toHaveBeenCalledWith(camera);
  act(() => change('active'));
  expect(native.startTracking).toHaveBeenCalledTimes(3);
  act(() => tree.unmount());
  expect(native.stop).toHaveBeenCalledTimes(3);
  jest.useRealTimers();
});

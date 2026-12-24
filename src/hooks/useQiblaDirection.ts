import { useCallback, useState } from 'react';
import { AppState, DeviceEventEmitter, NativeModules } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  useSharedValue,
  useReducedMotion,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { hapticSuccess } from '../utils/appHaptics';
import {
  createQiblaTracker,
  STALE_MS,
  type Direction,
} from '../utils/qiblaGuidance';

const starting: Direction = { status: 'starting', degrees: 0, magnetic: false };
let nextSession = 0;
type Sample = {
  session: number;
  heading: number;
  quality: number;
  time: number;
  magnetic?: boolean;
};
const native = NativeModules.QiblaCompass as
  | undefined
  | {
      startTracking: (
        id: number,
        lat: number,
        lon: number,
        camera: boolean,
      ) => Promise<boolean>;
      stop: (id: number) => void;
    };

export function useQiblaDirection(
  lat: number,
  lon: number,
  bearing: number,
  camera = false,
) {
  const [direction, setDirection] = useState<Direction>(starting);
  const angle = useSharedValue(0);
  const reduced = useReducedMotion();

  useFocusEffect(
    useCallback(() => {
      let off: (() => void) | undefined;
      let lastBuzz = -Infinity;
      function begin() {
        if (off) return;
        const id = ++nextSession;
        let active = true;
        let tracker = createQiblaTracker(bearing);
        let lastState = starting;
        let lastPaint = 0;
        let lastTarget = 0;
        let lastEvent = Date.now();
        let lastSample = -Infinity;
        setDirection(starting);

        function unavailable() {
          if (!active || lastState.status === 'unavailable') return;
          tracker = createQiblaTracker(bearing);
          lastState = { ...starting, status: 'unavailable' };
          setDirection(lastState);
        }
        function sample(event: Sample) {
          if (
            !active ||
            event.session !== id ||
            !Number.isFinite(event.time) ||
            event.time <= lastSample
          )
            return;
          lastSample = event.time;
          const now = Date.now();
          lastEvent = now;
          const { status, degrees, continuous, initial } = tracker(
            event.heading,
            event.quality,
            event.time,
          );
          // Interpolate only the small remaining gap between fused readings.
          // Neither the cardinal marks nor the needle need a React frame.
          if (
            event.quality === 0 &&
            (initial || Math.abs(continuous - lastTarget) >= 0.32)
          ) {
            lastTarget = continuous;
            angle.value =
              initial || reduced
                ? continuous
                : withTiming(continuous, {
                    duration: 42,
                    easing: Easing.out(Easing.quad),
                  });
          }
          if (
            status === lastState.status &&
            ((status !== 'left' && status !== 'right') ||
              now - lastPaint < 85 ||
              degrees === lastState.degrees)
          )
            return;
          if (status === 'aligned' && now - lastBuzz > 2200) {
            lastBuzz = now;
            hapticSuccess();
          }
          lastState = { status, degrees, magnetic: !!event.magnetic };
          lastPaint = now;
          setDirection(lastState);
        }
        const listener = DeviceEventEmitter.addListener(
          'SazdaQiblaHeading',
          sample,
        );
        const watchdog = setInterval(() => {
          if (
            Date.now() - lastEvent >
            (lastSample === -Infinity ? 3200 : STALE_MS)
          )
            unavailable();
        }, 400);
        off = () => {
          active = false;
          listener.remove();
          clearInterval(watchdog);
          native?.stop(id);
        };
        if (!native?.startTracking) unavailable();
        else
          native
            .startTracking(id, lat, lon, camera)
            .then(ok => {
              if (!ok) unavailable();
            })
            .catch(unavailable);
      }
      const stop = () => {
        off?.();
        off = undefined;
        setDirection(starting);
      };
      const activity = AppState.addEventListener('change', state => {
        if (state === 'active') begin();
        else stop();
      });
      if (!AppState.currentState || AppState.currentState === 'active') begin();
      return () => {
        activity.remove();
        stop();
      };
    }, [lat, lon, bearing, angle, reduced, camera]),
  );
  return { direction, angle };
}

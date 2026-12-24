import { useCallback, useEffect } from 'react';
import {
  useCompetingGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import {
  Easing,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { motion } from '../../../theme/motion';

const settle = { duration: 310, dampingRatio: 0.81 };

// One pull is one bead in either hand. A fast flick still needs deliberate
// horizontal travel. Returning to the centre or scrolling never commits.
export function pullStep(
  x: number,
  y: number,
  velocity: number,
  pitch: number,
) {
  'worklet';
  const distance = Math.abs(x);
  if (distance < Math.abs(y) || distance < 16) return 0;
  if (
    distance < pitch * 0.46 &&
    !(x * velocity > 0 && Math.abs(velocity) > 560)
  )
    return 0;
  return x < 0 ? 1 : -1;
}

export function useBeadGesture(
  size: number,
  reduced: boolean,
  increment: () => void,
  revision: number,
) {
  const pitch = (size * 70) / 320;
  const travel = useSharedValue(0);
  const anchor = useSharedValue(0);
  const direction = useSharedValue(1);
  const press = useSharedValue(0);
  const multiple = useSharedValue(false);
  const version = useSharedValue(revision);

  const draw = useCallback(
    (steps: number) => {
      'worklet';
      if (reduced) return;
      anchor.value += steps * direction.value;
      travel.value =
        steps === 1
          ? withSpring(anchor.value, settle)
          : withTiming(anchor.value, {
              duration: 420,
              easing: Easing.bezier(...motion.soft),
            });
    },
    [anchor, direction, reduced, travel],
  );

  useEffect(() => {
    scheduleOnUI(() => {
      'worklet';
      if (version.value !== revision) {
        version.value = revision;
        draw(2);
      }
    });
  }, [draw, revision, version]);

  const tap = useTapGesture({
    maxDistance: 10,
    maxDuration: 900,
    onBegin: () => {
      'worklet';
      multiple.value = false;
      press.value = reduced ? 1 : withTiming(1, { duration: 65 });
    },
    onTouchesDown: e => {
      'worklet';
      if (e.numberOfTouches > 1) multiple.value = true;
    },
    onActivate: () => {
      'worklet';
      if (multiple.value) return;
      draw(1);
      scheduleOnRN(increment);
    },
    onFinalize: () => {
      'worklet';
      press.value = reduced ? 0 : withSpring(0, motion.settle);
    },
  });

  const pan = usePanGesture({
    maxPointers: 1,
    activeOffsetX: [-10, 10],
    failOffsetY: [-11, 11],
    onTouchesDown: e => {
      'worklet';
      if (e.numberOfTouches > 1) multiple.value = true;
    },
    onUpdate: e => {
      'worklet';
      if (reduced || multiple.value) return;
      const distance = Math.max(-1, Math.min(1, -e.translationX / pitch));
      direction.value = distance < 0 ? -1 : 1;
      travel.value = anchor.value + distance;
    },
    onDeactivate: e => {
      'worklet';
      const step =
        e.canceled || multiple.value
          ? 0
          : pullStep(e.translationX, e.translationY, e.velocityX, pitch);
      if (step) {
        direction.value = step;
        draw(1);
        scheduleOnRN(increment);
      } else if (!reduced) {
        travel.value = withSpring(anchor.value, settle);
      }
    },
  });
  const gesture = useCompetingGestures(tap, pan);
  const activate = useCallback(() => {
    scheduleOnUI(draw, 1);
    increment();
  }, [draw, increment]);
  return { gesture, travel, direction, press, activate };
}

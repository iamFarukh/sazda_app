import { useCallback, useLayoutEffect } from 'react';
import { I18nManager } from 'react-native';
import { useLongPressGesture } from 'react-native-gesture-handler';
import {
  ReduceMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { hapticLight } from '../../../utils/appHaptics';

export const direction = I18nManager.isRTL ? -1 : 1;
function tick(at: number) {
  // Discard stale crossings after a JS stall rather than replaying a buzz train.
  if (Date.now() - at < 90) hapticLight();
}
const settle = {
  stiffness: 490,
  damping: 40,
  mass: 0.74,
  overshootClamping: true,
};

export function dockPosition(
  x: number,
  width: number,
  count: number,
  rtl: boolean,
) {
  'worklet';
  const slot = ((rtl ? width - x : x) * count) / width - 0.5;
  return Math.max(0, Math.min(count - 1, slot));
}

// A narrow dead band stops a resting fingertip buzzing across a boundary.
export function dockSlot(position: number, previous: number) {
  'worklet';
  return Math.abs(position - previous) < 0.55 ? previous : Math.round(position);
}

export function useDockGesture(
  index: number,
  count: number,
  hidden: boolean,
  reduced: boolean,
  commit: (target: number, crossed: boolean) => void,
  longPress: (target: number) => void,
) {
  const width = useSharedValue(0);
  const selected = useSharedValue(index);
  const accepted = useSharedValue(index);
  const preview = useSharedValue(-1);
  const origin = useSharedValue(0);
  const dragging = useSharedValue(false);
  const crossed = useSharedValue(false);
  const lift = useSharedValue(0);
  const hold = useSharedValue(0);
  const lastTick = useSharedValue(0);

  const move = useCallback(
    (target: number) => {
      'worklet';
      selected.value = reduced ? target : withSpring(target, settle);
    },
    [reduced, selected],
  );

  // A previous navigation render or a veto may arrive during a new press.
  // Update the rollback destination without stealing the new gesture.
  const sync = useCallback(
    (target: number) => {
      'worklet';
      if (accepted.value === target) return;
      accepted.value = target;
      if (preview.value < 0) move(target);
    },
    [accepted, move, preview],
  );
  const select = useCallback(
    (target: number) => scheduleOnUI(sync, target),
    [sync],
  );
  useLayoutEffect(() => select(index), [index, select]);

  // Zero minimum duration gives one native recognizer ownership from touch
  // down to release, including stationary holds. Never navigate on crossing.
  const gesture = useLongPressGesture({
    enabled: !hidden,
    minDuration: 0,
    maxDistance: 800,
    shouldCancelWhenOutside: false,
    cancelsJSResponder: true,
    onActivate: e => {
      'worklet';
      if (width.value <= 0 || e.numberOfPointers > 1) return;
      const start = Math.round(
        dockPosition(e.x, width.value, count, direction < 0),
      );
      origin.value = e.x;
      preview.value = start;
      dragging.value = false;
      crossed.value = false;
      lift.value = reduced ? 0 : withTiming(1, { duration: 110 });
      move(start);
      // This value measures hold duration only, even under reduced motion.
      hold.value = 0;
      hold.value = withTiming(
        1,
        { duration: 380, reduceMotion: ReduceMotion.Never },
        done => {
          if (done && preview.value === start && !dragging.value) {
            if (!reduced) lift.value = withSpring(1.32, settle);
            scheduleOnRN(longPress, start);
          }
        },
      );
    },
    onTouchesMove: e => {
      'worklet';
      const point = e.changedTouches[0];
      if (!point || preview.value < 0 || width.value <= 0) return;
      if (point.y < -20 || point.y > 71 || e.numberOfTouches > 1) {
        hold.value = 0;
        preview.value = -1;
        lift.value = reduced ? 0 : withSpring(0, settle);
        move(accepted.value);
        return;
      }
      if (!dragging.value) {
        if (Math.abs(point.x - origin.value) < 6) return;
        dragging.value = true;
        hold.value = 0;
      }
      const position = dockPosition(point.x, width.value, count, direction < 0);
      const slot = dockSlot(position, preview.value);
      selected.value = reduced ? slot : position;
      if (slot !== preview.value) {
        preview.value = slot;
        crossed.value = true;
        const now = Date.now();
        if (now - lastTick.value > 48) {
          lastTick.value = now;
          scheduleOnRN(tick, now);
        }
      }
    },
    onFinalize: e => {
      'worklet';
      const slot = preview.value;
      if (slot < 0) return;
      preview.value = -1;
      hold.value = 0;
      lift.value = reduced ? 0 : withSpring(0, settle);
      if (
        e.canceled ||
        hidden ||
        width.value <= 0 ||
        e.x < -14 ||
        e.x > width.value + 14 ||
        e.y < -20 ||
        e.y > 71
      ) {
        move(accepted.value);
        return;
      }
      const target = dockSlot(
        dockPosition(e.x, width.value, count, direction < 0),
        slot,
      );
      move(target);
      // Returning to the original tab during a scrub shouldn't scroll it to top.
      if (dragging.value && target === accepted.value) return;
      accepted.value = target;
      scheduleOnRN(commit, target, crossed.value);
    },
  });
  return { gesture, width, selected, lift, select };
}

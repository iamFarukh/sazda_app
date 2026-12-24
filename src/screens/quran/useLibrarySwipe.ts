import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { usePanGesture } from 'react-native-gesture-handler';
import {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { motion } from '../../theme/motion';
import { hapticLight } from '../../utils/appHaptics';
import { sections, type Section } from './quranLibrary';

const last = sections.length - 1;
const settle = { damping: 22, stiffness: 240, overshootClamping: true };
const tapTiming = { duration: 185, easing: Easing.bezier(...motion.soft) };

// Rows below the rail follow the finger while the neighbouring section peeks
// in from the side. The rail's underline tracks the same fraction. Only a
// finished swipe changes the list, after the next rows already fill the page.
export function useLibrarySwipe({
  active,
  displayed,
  jump,
  select,
  drag,
  epoch,
  headerEnd,
  offset,
  railHeight,
  pageWidth,
  reduced,
  enabled,
}: {
  active: Section;
  displayed: Section;
  jump: (next: Section) => void;
  select: (next: Section) => void;
  drag: SharedValue<number>;
  epoch: SharedValue<number>;
  headerEnd: SharedValue<number>;
  offset: SharedValue<number>;
  railHeight: SharedValue<number>;
  pageWidth: number;
  reduced: boolean;
  enabled: boolean;
}) {
  const index = useSharedValue(sections.indexOf(active));
  const position = useSharedValue(sections.indexOf(active));
  const armed = useSharedValue(false);
  const base = useSharedValue(0);
  const landing = useRef(false);
  const tapStep = useRef(0);
  // The peeking rows change only once they are off screen again.
  const [peekFrom, setPeekFrom] = useState(displayed);
  // A tapped section slides in beside the current rows, even if not adjacent.
  const [tapTo, setTapTo] = useState<Section | null>(null);

  useLayoutEffect(() => {
    const target = sections.indexOf(active);
    index.value = target;
    position.value = reduced
      ? target
      : withTiming(target, {
          duration: 195,
          easing: Easing.bezier(...motion.soft),
        });
  }, [active, index, position, reduced]);

  useLayoutEffect(() => {
    if (!landing.current) {
      setPeekFrom(displayed);
      return;
    }
    landing.current = false;
    // Wait for the new rows to mount under the peek before swapping them in.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        drag.value = 0;
        setPeekFrom(displayed);
        setTapTo(null);
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [displayed, drag]);

  const finish = useCallback(
    (from: number, target: number, tapped: boolean) => {
      if (epoch.value !== from) return;
      landing.current = true;
      if (!tapped) hapticLight();
      jump(sections[target]);
    },
    [epoch, jump],
  );

  // Start the slide once the tapped section's rows are mounted beside the list.
  useLayoutEffect(() => {
    if (tapTo === null) return;
    const from = epoch.value;
    const target = sections.indexOf(tapTo);
    drag.value = withTiming(-tapStep.current * pageWidth, tapTiming, done => {
      if (done) scheduleOnRN(finish, from, target, true);
    });
  }, [tapTo, drag, epoch, finish, pageWidth]);

  const pan = usePanGesture({
    enabled,
    activeOffsetX: [-14, 14],
    failOffsetY: [-10, 10],
    onActivate: e => {
      'worklet';
      const railBottom =
        Math.max(0, headerEnd.value - offset.value) + railHeight.value;
      armed.value = drag.value === 0 && e.y - e.translationY > railBottom;
      base.value = index.value;
    },
    onUpdate: e => {
      'worklet';
      if (!armed.value || pageWidth <= 0) return;
      const i = base.value;
      let x = e.translationX;
      if ((x > 0 && i === 0) || (x < 0 && i === last)) x *= 0.28;
      x = Math.max(-pageWidth, Math.min(pageWidth, x));
      drag.value = x;
      position.value = i - x / pageWidth;
    },
    onDeactivate: e => {
      'worklet';
      if (!armed.value) return;
      armed.value = false;
      const i = base.value;
      const x = drag.value;
      const step = x < 0 ? 1 : -1;
      const target = i + step;
      const flick = Math.abs(e.velocityX) > 520 && e.velocityX * x > 0;
      const commit =
        !e.canceled &&
        target >= 0 &&
        target <= last &&
        (Math.abs(x) > pageWidth * 0.3 || flick);
      if (!commit) {
        drag.value = reduced ? 0 : withSpring(0, settle);
        position.value = reduced ? i : withSpring(i, settle);
        return;
      }
      const from = epoch.value;
      const timing = {
        duration: reduced
          ? 0
          : Math.max(120, 260 * (1 - Math.abs(x) / pageWidth)),
        easing: Easing.bezier(...motion.soft),
      };
      position.value = withTiming(target, timing);
      drag.value = withTiming(-step * pageWidth, timing, done => {
        if (done) scheduleOnRN(finish, from, target, false);
      });
    },
  });

  // A tab press during a swipe wins. Put the rows back immediately.
  const interrupt = useCallback(() => {
    epoch.value += 1;
    landing.current = false;
    cancelAnimation(drag);
    drag.value = 0;
    setTapTo(null);
  }, [drag, epoch]);

  const go = useCallback(
    (next: Section) => {
      const current = sections.indexOf(displayed);
      const target = sections.indexOf(next);
      if (next === tapTo) return;
      if (!enabled || reduced || pageWidth <= 0 || armed.value) {
        select(next);
        return;
      }
      if (target === current) {
        if (tapTo === null) {
          select(next);
          return;
        }
        interrupt();
        position.value = withTiming(current, tapTiming);
        return;
      }
      interrupt();
      hapticLight();
      tapStep.current = target > current ? 1 : -1;
      position.value = withTiming(target, tapTiming);
      setTapTo(next);
    },
    [displayed, tapTo, enabled, reduced, pageWidth, armed, select, interrupt, position],
  );

  const slide = useAnimatedStyle(() => ({
    transform: [{ translateX: drag.value }],
  }));
  const peekFrame = useAnimatedStyle(() => ({
    opacity: drag.value === 0 ? 0 : 1,
    transform: [
      {
        translateY:
          Math.max(0, headerEnd.value - offset.value) + railHeight.value,
      },
    ],
  }));
  const before = useAnimatedStyle(() => ({
    transform: [{ translateX: drag.value - pageWidth }],
  }));
  const after = useAnimatedStyle(() => ({
    transform: [{ translateX: drag.value + pageWidth }],
  }));

  const at = sections.indexOf(peekFrom);
  const tapped = tapTo === null ? -1 : sections.indexOf(tapTo);
  return {
    pan,
    position,
    interrupt,
    go,
    highlight: tapTo ?? active,
    slide,
    peekFrame,
    before,
    after,
    previous:
      tapTo !== null && tapped < at ? tapTo : at > 0 ? sections[at - 1] : null,
    next:
      tapTo !== null && tapped > at
        ? tapTo
        : at < last
        ? sections[at + 1]
        : null,
  };
}

import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import {
  Easing,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { motion } from '../../theme/motion';
import { hapticLight } from '../../utils/appHaptics';
import type { Section } from './quranLibrary';

// The underline can respond immediately. Change the rows only at the
// midpoint of the dissolve, with no translation of the text itself.
export function useLibrarySection(
  offset: SharedValue<number>,
  headerEnd: SharedValue<number>,
  scrollTo: (y: number, animated: boolean) => void,
  reduced: boolean,
  onSelect?: (next: Section) => void,
) {
  const [active, setActive] = useState<Section>('Surahs');
  const [displayed, setDisplayed] = useState<Section>('Surahs');
  const requested = useRef<Section>('Surahs');
  const sequence = useRef(0);
  const cover = useSharedValue(0);

  const swap = useCallback(
    (id: number, next: Section, pinnedAt: number | null) => {
      // A new tap can arrive after the UI thread scheduled this callback.
      if (id !== sequence.current) return;
      if (pinnedAt !== null) scrollTo(pinnedAt, false);
      setDisplayed(next);
    },
    [scrollTo],
  );

  const uncover = useCallback(() => {
    cover.value = reduced
      ? 0
      : withTiming(0, {
          duration: 215,
          easing: Easing.bezier(...motion.soft),
        });
  }, [cover, reduced]);

  useLayoutEffect(() => {
    if (requested.current === displayed) uncover();
  }, [displayed, uncover]);

  const select = useCallback(
    (next: Section) => {
      if (requested.current === next) {
        if (next === displayed) scrollTo(0, !reduced);
        return;
      }
      requested.current = next;
      const id = ++sequence.current;
      hapticLight();
      onSelect?.(next);
      setActive(next);
      if (next === displayed) {
        // Reverse an unfinished change, including a pending React commit.
        setDisplayed(next);
        uncover();
        return;
      }
      if (reduced) {
        swap(id, next, offset.value > headerEnd.value ? headerEnd.value : null);
        return;
      }
      cover.value = withTiming(
        0.66,
        { duration: 110, easing: Easing.inOut(Easing.quad) },
        finished => {
          if (finished) {
            const pinnedAt =
              offset.value > headerEnd.value ? headerEnd.value : null;
            scheduleOnRN(swap, id, next, pinnedAt);
          }
        },
      );
    },
    [
      displayed,
      scrollTo,
      reduced,
      cover,
      swap,
      offset,
      headerEnd,
      uncover,
      onSelect,
    ],
  );

  // A finished swipe has already shown the next rows, so switch without the
  // dissolve.
  const jump = useCallback(
    (next: Section) => {
      if (requested.current === next) return;
      requested.current = next;
      sequence.current += 1;
      cover.value = 0;
      if (offset.value > headerEnd.value) scrollTo(headerEnd.value, false);
      setActive(next);
      setDisplayed(next);
    },
    [cover, offset, headerEnd, scrollTo],
  );

  return { active, displayed, select, cover, jump };
}

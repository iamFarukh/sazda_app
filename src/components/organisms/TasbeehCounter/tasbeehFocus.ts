import type { SharedValue } from 'react-native-reanimated';
import { create } from 'zustand';

// The dock lives outside the Tools stack. Share the screen's animation clock
// only while Tasbeeh owns it, never store animation frames or saved counts.
export const useTasbeehDock = create<{
  progress: SharedValue<number> | null;
  hidden: boolean;
}>(() => ({ progress: null, hidden: false }));

export function controlsOpacity(progress: number) {
  'worklet';
  return Math.max(0, 1 - progress * 1.3);
}

// Reserve room for the completion message below the beads. If the phrase is
// unusually long the original scroll view still owns all of the content.
export function focusGeometry(size: number, width: number, room: number) {
  'worklet';
  const extra = Math.max(
    0,
    Math.min(width - 36 - size, size * 0.19, 420 - size, room * 0.46),
  );
  const shift = Math.max(0, Math.min(110, room - extra / 2 - 8));
  return { shift, scale: 1 + extra / size };
}

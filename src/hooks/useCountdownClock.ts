import { useCallback, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

// Keep high-frequency ticks inside the visible countdown, separate from the
// screen's prayer schedule, and resync to wall time after returning to the app.
// Focus changes only start and stop the timer. Returning within the same
// minute (or second, near the target) keeps the previous value, so a tab
// switch doesn't re-render the screen that owns the countdown.
export function useCountdownClock(
  target: number | undefined,
  showSecondsBelowMs: number,
) {
  const [now, setNow] = useState(Date.now);
  useFocusEffect(
    useCallback(() => {
      if (!target) return;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const update = () => {
        const current = Date.now();
        const interval = target - current > showSecondsBelowMs ? 60000 : 1000;
        setNow(previous =>
          previous < target &&
          current < target &&
          Math.floor(previous / interval) === Math.floor(current / interval)
            ? previous
            : current,
        );
        if (current >= target) return;
        timer = setTimeout(update, interval - (current % interval));
      };
      const refresh = (state: string) => {
        if (timer != null) clearTimeout(timer);
        if (state === 'active') update();
      };
      refresh(AppState.currentState ?? 'active');
      const subscription = AppState.addEventListener('change', refresh);
      return () => {
        subscription.remove();
        if (timer != null) clearTimeout(timer);
      };
    }, [target, showSecondsBelowMs]),
  );
  return now;
}

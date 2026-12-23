import { createContext, useContext } from 'react';
import { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { phase } from '../screens/onboarding/journeyMotion';

// A single UI clock owns both screens only while the login is being dismissed.
// A restored session starts at the final presentation, including on tab returns.
export const HomeArrival = createContext<SharedValue<number> | null>(null);

export function useHomeArrival(start: number, end: number, lift: number) {
  const clock = useContext(HomeArrival);
  return useAnimatedStyle(() => {
    const t = clock ? phase(clock.value, start, end) : 1;
    return { opacity: t, transform: [{ translateY: (1 - t) * lift }] };
  });
}

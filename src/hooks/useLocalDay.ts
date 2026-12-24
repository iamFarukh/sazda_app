import { useCallback, useState } from 'react';
import { AppState, DeviceEventEmitter } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { dayjs } from '../utils/dayjs';

const localKey = () => dayjs().format('DD-MM-YYYY');

// The device's civil day as `DD-MM-YYYY`. It rolls over at local midnight
// while focused and catches up when the app or a time zone change returns.
export function useLocalDay() {
  const [key, setKey] = useState(localKey);
  useFocusEffect(
    useCallback(() => {
      let timer: ReturnType<typeof setTimeout>;
      const sync = () => {
        clearTimeout(timer);
        if (AppState.currentState !== 'active') return;
        const now = dayjs();
        setKey(now.format('DD-MM-YYYY'));
        timer = setTimeout(sync, now.add(1, 'day').startOf('day').diff(now));
      };
      sync();
      const state = AppState.addEventListener('change', sync);
      const zone = DeviceEventEmitter.addListener('SazdaTimeZoneChanged', sync);
      return () => {
        clearTimeout(timer);
        state.remove();
        zone.remove();
      };
    }, []),
  );
  return key;
}

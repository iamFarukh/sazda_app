import { startTransition, useEffect, useState } from 'react';
import { Platform } from 'react-native';

// Keep the native stack's first commit small. Only defer work that doesn't
// change the position of the first visible content, such as adjacent pages.
export function useAfterFirstFrame() {
  const [ready, setReady] = useState(Platform.OS !== 'android');
  useEffect(() => {
    if (ready) return;
    const frame = requestAnimationFrame(() => {
      startTransition(() => setReady(true));
    });
    return () => cancelAnimationFrame(frame);
  }, [ready]);
  return ready;
}

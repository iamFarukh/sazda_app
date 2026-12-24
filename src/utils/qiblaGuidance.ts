import { headingDelta, isQiblaAligned } from './qiblaBearing';

export type Guidance =
  | 'starting'
  | 'unavailable'
  | 'flat'
  | 'calibrate'
  | 'left'
  | 'right'
  | 'around'
  | 'hold'
  | 'aligned';
export type Direction = {
  status: Guidance;
  degrees: number;
  magnetic: boolean;
};

export const HOLD_MS = 300;
export const STALE_MS = 1200;

// Keep motion, labels and confirmation on one continuous heading. The
// sensor timestamp is monotonic even if events reach JS in a batch.
export function createQiblaTracker(bearing: number) {
  let raw: number | undefined;
  let filtered = 0;
  let lastTime = -Infinity;
  let degrees = 0;
  let since: number | undefined;
  let holdStart = 0;
  let aligned = false;
  let opposite = false;
  let lastStatus: Guidance = 'starting';
  let jump: { time: number; heading: number } | undefined;
  return (heading: number, quality: number, now: number) => {
    const elapsed = now - lastTime;
    const reset = (status: Guidance) => {
      since = jump = raw = undefined;
      aligned = opposite = false;
      return { continuous: filtered, initial: true, status, degrees: 0 };
    };
    if (quality === 2) return reset('flat');
    if (quality !== 0 || !Number.isFinite(heading)) return reset('calibrate');
    if (elapsed > STALE_MS) reset('starting');

    // A magnetic spike should never spin the needle through a half turn.
    // Only reacquire a large discontinuity once the new direction persists.
    if (
      raw !== undefined &&
      Math.abs(headingDelta(heading, raw)) >
        Math.min(100, Math.max(55, elapsed * 0.65))
    ) {
      if (!jump || Math.abs(headingDelta(heading, jump.heading)) > 22) {
        jump = { time: now, heading };
      }
      since = undefined;
      aligned = false;
      if (now - jump.time < 120) {
        // Keep the last good direction on screen while rejecting one bad
        // sample, but never continue to claim a confirmed alignment.
        return {
          continuous: filtered,
          initial: false,
          status: lastStatus === 'aligned' ? ('hold' as const) : lastStatus,
          degrees,
        };
      }
      raw = undefined;
    }
    jump = undefined;
    const initial = raw === undefined;
    const travel = headingDelta(heading, filtered);
    if (initial) filtered = heading;
    else {
      // Damp small wobble, but follow deliberate turns promptly at any Hz.
      const tau = 16 + 95 / (1 + (travel / 2.5) ** 2);
      filtered += travel * (1 - Math.exp(-Math.max(1, elapsed) / tau));
    }
    lastTime = now;
    raw = heading;
    const delta = headingDelta(bearing, filtered);
    const error = Math.abs(delta);
    if (initial || Math.abs(error - degrees) >= 0.7)
      degrees = Math.round(error);
    // Test the real reading as well so a fast sweep cannot land on a
    // filtered but already outdated direction.
    const dialInside = isQiblaAligned(delta, aligned);
    const inside =
      dialInside && isQiblaAligned(headingDelta(bearing, heading), aligned);
    if (!inside) since = undefined;
    else if (
      since === undefined ||
      (!aligned && Math.abs(headingDelta(heading, holdStart)) > 3)
    ) {
      since = now;
      holdStart = heading;
    }
    aligned = since !== undefined && now - since >= HOLD_MS;
    opposite = error >= (opposite ? 171 : 176);
    const status: Guidance = aligned
      ? 'aligned'
      : dialInside
      ? 'hold'
      : opposite
      ? 'around'
      : delta < 0
      ? 'left'
      : 'right';
    lastStatus = status;
    return { continuous: filtered, initial, status, degrees };
  };
}

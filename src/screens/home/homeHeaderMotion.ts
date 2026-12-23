import { phase } from '../onboarding/journeyMotion';

// Keep the same live clock in the scroll view. Its top edge moves through
// the space vacated by the date, then stays just below the system inset.
export function clockMotion(
  offset: number,
  header: number,
  compact: boolean,
  reduced: boolean,
) {
  'worklet';
  const y = Math.max(0, offset);
  const distance = Math.max(1, header);
  const travel = distance * 2.45;
  const progress = Math.min(1, y / travel);
  const t = reduced ? Number(progress >= 0.67) : progress;
  const shrink = phase(t, 0, 1);
  const rise = reduced ? Math.min(y, distance) : distance * t * (2 - t);
  return {
    translateY: y - rise,
    top: header - rise,
    scale: 1 - (compact ? 0.4 : 0.48) * shrink,
    countdown: 1 - phase(t, 0.04, 0.58),
  };
}

// On short screens the schedule can reach the status bar. Let its heading
// take over just before it reaches the clock.
export function headerClearance(room: number, reduced: boolean) {
  'worklet';
  return reduced ? Number(room >= 135) : phase(room, 104, 180);
}

// The centre finial sits 14% down the artwork. Pin the painting behind
// the rising sheet once it reaches the measured lower edge of the time.
export function landscapeOffset(
  scroll: number,
  frameHeight: number,
  artworkHeight: number,
  clockBottom: number,
  reduced: boolean,
) {
  'worklet';
  const y = Math.max(0, scroll);
  const drift = reduced ? 0 : Math.min(17, y * 0.09);
  const finial = frameHeight - y - artworkHeight * 0.86;
  return Math.max(drift, clockBottom + 11 - finial);
}

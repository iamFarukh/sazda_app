import { crescent, innerRim, outerRim } from '../../components/atoms/sazdaMarkPaths';

export const pages = [
  {
    title: 'Time for prayer',
    body: 'Check prayer times, set Adhan reminders and track your daily prayers.',
  },
  {
    title: 'Your daily Quran',
    body: 'Listen to recitations, read translations and return to the ayah where you left off.',
  },
  {
    title: 'Find the Qibla',
    body: 'Use the compass to face the Kaaba in Makkah, wherever you are.',
  },
  {
    title: 'A moment of dhikr',
    body: 'Count each remembrance with the tasbeeh and find duas for everyday moments.',
  },
];
export const lastPage = pages.length - 1;

// The same anchor is used by the travelling crescent and the actual sign-in header.
export function welcomeLayout(height: number, inset: number) {
  const skyHeight = Math.max(270, height * 0.5);
  return { skyHeight, markY: Math.round(inset + (skyHeight - inset) * 0.28) };
}

export function loginLayout(height: number, inset: number, fontScale: number) {
  const { markY } = welcomeLayout(height, inset);
  const compact = height < 760 || fontScale > 1.22;
  // Keep the wordmark above the central spire at 53% of the artwork.
  const smallBrand = height < 760;
  const wordmarkHeight = (smallBrand ? 43 : 58) * Math.min(fontScale, 1.2);
  const sceneHeight = Math.max(
    (markY + 38 + wordmarkHeight) / (smallBrand ? 0.52 : 0.505),
    height * (compact ? 0.48 : 0.535),
  );
  return { markY, compact, smallBrand, sceneHeight };
}

export function phase(value: number, start: number, end: number) {
  'worklet';
  const t = Math.min(1, Math.max(0, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export function boundPage(value: number) {
  'worklet';
  return Math.max(0, Math.min(lastPage, value));
}

// If a drag interrupts a page turn, keep it on that same pair of pages.
// Treat the very end of a spring as settled so the next swipe can start.
export function dragPage(start: number, position: number) {
  'worklet';
  const anchor = Math.round(start);
  if (Math.abs(start - anchor) < 0.025) {
    return boundPage(Math.max(anchor - 1, Math.min(anchor + 1, position)));
  }
  return Math.max(Math.floor(start), Math.min(Math.ceil(start), position));
}

// Apply the same limits to the projected momentum as to the finger.
export function releasePage(start: number, position: number, velocity: number) {
  'worklet';
  const projected = position + Math.max(-0.48, Math.min(0.48, velocity * 0.16));
  return Math.round(dragPage(start, projected));
}

// The two drawings share a 360 × 255 viewBox. Match their rims throughout
// the last page turn, including when a swipe changes direction mid-flight.
export function ringPose(progress: number, isBeads: boolean, artScale: number) {
  'worklet';
  const t = phase(progress, 2, 2.88);
  const radius = 108 - 15 * t;
  const center = 133 - 29 * t;
  const scale = radius / (isBeads ? 93 : 108);
  const offset = (isBeads ? 104 : 133) - 127.5;
  return {
    scale,
    translateY: (center - 127.5 - offset * scale) * artScale,
    opacity: isBeads
      ? phase(progress, 2.1, 2.65)
      : 1 - phase(progress, 2.28, 2.69),
  };
}

// Travel on a shallow arc with a horizontal departure and a vertical arrival.
// The same coordinate is used for direct manipulation and button-driven motion.
export function moonPosition(
  progress: number,
  width: number,
  skyY: number,
  beadY: number,
) {
  'worklet';
  const t = Math.min(1, Math.max(0, progress - 2));
  const skyX = width * 0.06 + 56 + Math.min(progress, 2) * 22;
  return {
    x: skyX + (width / 2 - skyX) * t * (2 - t),
    y: skyY + (beadY - skyY) * t * t * (2 - t),
  };
}

// Matching cubic segments keep the lower edge fixed as the sun wanes.
const sunRim = [
  93, 52, 92, 44, 89, 36, 86, 28, 81, 22, 74, 17, 69, 13, 63, 11, 56, 10,
];
const sun = outerRim + 'C' + sunRim.join(' ') + 'Z';

export function illuminatedPath(progress: number) {
  'worklet';
  if (progress <= 1) return sun;
  if (progress >= 2) return crescent;
  const t = progress - 1;
  let path = outerRim + 'C';
  for (let i = 0; i < sunRim.length; i++) {
    const point = sunRim[i] + (innerRim[i] - sunRim[i]) * t;
    path += Math.round(point * 100) / 100 + ' ';
  }
  return path + 'Z';
}

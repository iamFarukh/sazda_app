import type { PrayerTimingsDay } from '../services/prayerTimesApi';
import type { DailyPrayerName } from './prayerSchedule';

// Positions are local wall-clock minutes, just like the prayer times. Sunset
// can differ from Maghrib. Never use the next prayer as a daylight proxy.
const colors = {
  midnight: ['#091934', '#152E58', '#52577B', 1],
  fajr: ['#253465', '#50528A', '#FFBDAC', 0.93],
  sunrise: ['#FFC9B7', '#FFD3BF', '#FFF2B6', 0.22],
  morning: ['#8BD4FF', '#C5EAFF', '#FFF1D7', 0],
  noon: ['#65C2F4', '#AFE4FF', '#E9F9FF', 0],
  asr: ['#99CEF0', '#FFE1BB', '#FFE79E', 0.04],
  sunset: ['#EDACBF', '#FFAA8F', '#FFD083', 0.57],
  isha: ['#0A2249', '#1B4276', '#695A87', 1],
} as const;
export type LightPeriod = keyof typeof colors;
type Stop = [number, LightPeriod];
export function mix(a: string, b: string, t: number) {
  let result = '#';
  for (const index of [1, 3, 5]) {
    const x = parseInt(a.slice(index, index + 2), 16);
    const y = parseInt(b.slice(index, index + 2), 16);
    result += Math.round(x + (y - x) * t)
      .toString(16)
      .padStart(2, '0');
  }
  return result;
}
export function minute(time: string) {
  const m = /^(\d{1,2}):(\d{2})/.exec(time);
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return NaN;
  return Number(m[1]) * 60 + Number(m[2]);
}
const clamp = (value: number) => Math.max(0, Math.min(1, value));
export function solarLight(
  day: PrayerTimingsDay | null,
  now: Date,
  preview?: DailyPrayerName,
) {
  const rise = day && minute(day.Sunrise);
  const set = day && minute(day.Sunset || day.Maghrib);
  if (
    !day ||
    rise == null ||
    set == null ||
    !(rise >= 0 && set > rise && set < 1440)
  )
    return null;
  const at = preview
    ? minute(day[preview])
    : now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
  const noon = (set + rise) / 2;
  const fajr = Math.min(rise, minute(day.Fajr));
  const isha = Math.min(1440, Math.max(set, minute(day.Isha)));
  const asr = Math.max(noon, Math.min(set, minute(day.Asr)));
  const morning = rise + Math.min(55, (noon - rise) * 0.45);
  const stops: Stop[] = [
    [0, 'midnight'],
    [Math.max(0, fajr - 55), 'midnight'],
    [fajr, 'fajr'],
    [rise, 'sunrise'],
    [morning, 'morning'],
    [noon, 'noon'],
    [asr, 'asr'],
    [set, 'sunset'],
    [isha, 'isha'],
    [1440, 'midnight'],
  ];
  if (!Number.isFinite(at) || stops.some(([time]) => !Number.isFinite(time)))
    return null;
  const i = stops.findIndex(([time]) => time > at);
  if (i < 1) return null;
  const [from, period] = stops[i - 1],
    [to, next] = stops[i];
  const u = clamp((at - from) / (to - from));
  const t = u * u * (3 - 2 * u);
  const a = colors[period],
    b = colors[next];
  const shade = mix(a[0], b[0], t),
    middle = mix(a[1], b[1], t),
    horizon = mix(a[2], b[2], t);
  const night = a[3] + (b[3] - a[3]) * t;
  const sun = clamp((at - rise) / (set - rise));
  // Keep dawn and dusk legible across the clock, even when the top of
  // the sky is darker than the band above the domes.
  const lightText = night >= 0.74;
  const twilight = clamp(1 - Math.abs(night - 0.74) / 0.19);
  // Interpolate the tint too, so the sky never jumps when the ink swaps.
  const tint = mix('#FFE9CF', '#132251', clamp((night - 0.67) / 0.14));
  return {
    period,
    shade: mix(shade, tint, twilight * 0.42),
    middle: mix(middle, tint, twilight * 0.55),
    horizon,
    night,
    sun,
    lightText,
    sunVisible: clamp((at - rise + 10) / 18) * clamp((set - at + 10) / 18),
    moonVisible: clamp((night - 0.85) / 0.15),
    ink: lightText ? '#FFF9EA' : mix('#073A36', '#021315', twilight),
    secondary: lightText ? '#FFF3D8' : mix('#103F39', '#021315', twilight),
  };
}
export type Daylight = NonNullable<ReturnType<typeof solarLight>>;

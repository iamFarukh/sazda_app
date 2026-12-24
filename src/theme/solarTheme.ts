import type { PrayerTimingsDay } from '../services/prayerTimesApi';
import type { ThemeModeConfig } from './islamicThemeConfig';
import { mix, minute } from '../utils/prayerHeroAmbient';

// Paper, upper sky, reflected light. The dark arch and gold lettering remain
// legible at midday too. The last stop joins the next day's first exactly.
const light = {
  'Deep night': ['#08121d', '#07172a', '#4b547e'],
  'Pre-dawn': ['#181e35', '#171e3c', '#8878ae'],
  Dawn: ['#cabed0', '#2e304a', '#edb7ad'],
  Sunrise: ['#ffe9d9', '#34313b', '#ffba7b'],
  'Early morning': ['#fff5e5', '#123842', '#ffc981'],
  Morning: ['#f6f8f0', '#0b3441', '#ffda99'],
  Midday: ['#fbfaf4', '#093442', '#ffdeab'],
  Afternoon: ['#fcf6e9', '#0f3039', '#ffcd86'],
  'Golden hour': ['#ffedcf', '#263339', '#ffb764'],
  Sunset: ['#f4c5af', '#372731', '#ff9277'],
  Twilight: ['#494561', '#201f42', '#ae83ac'],
  Night: ['#101f2e', '#0b2136', '#817da3'],
  'Late night': ['#0b1820', '#081b30', '#64688b'],
} as const;
type Phase = keyof typeof light;
type Stop = [number, Phase];

export function solarStops(day?: PrayerTimingsDay | null): Stop[] | null {
  // With no usable location, only appearance gets an approximate civil day.
  const rise = day ? minute(day.Sunrise) : 360;
  const set = day ? minute(day.Sunset || day.Maghrib) : 1080;
  if (!(rise > 0 && set > rise && set < 1440)) return null;
  const noon = (rise + set) / 2;
  const half = noon - rise;
  const fajr = day ? minute(day.Fajr) : NaN;
  const isha = day ? minute(day.Isha) : NaN;
  const dawn = Math.min(rise, fajr > 0 && fajr < rise ? rise - fajr : 75);
  const dusk = Math.min(1440 - set, isha > set ? isha - set : 85);
  return [
    [0, 'Deep night'],
    [Math.max(0, rise - dawn - 55), 'Deep night'],
    [rise - dawn, 'Pre-dawn'],
    [rise - dawn * 0.32, 'Dawn'],
    [rise, 'Sunrise'],
    [rise + Math.min(55, half * 0.32), 'Early morning'],
    [rise + half * 0.52, 'Morning'],
    [noon, 'Midday'],
    [noon + half * 0.52, 'Afternoon'],
    [set - Math.min(60, half * 0.32), 'Golden hour'],
    [set, 'Sunset'],
    [set + dusk * 0.4, 'Twilight'],
    [set + dusk, 'Night'],
    [set + dusk + (1440 - set - dusk) * 0.6, 'Late night'],
    [1440, 'Deep night'],
  ];
}

export function solarSample(stops: Stop[], now: Date) {
  const seconds =
    (now.getHours() * 60 + now.getMinutes()) * 60 + now.getSeconds();
  const at = seconds / 60;
  const end = stops.findIndex(([time]) => time > at);
  const [from, phase] = stops[end - 1];
  const [to, next] = stops[end];
  const a = light[phase],
    b = light[next];
  // Many hours share the same deep-night palette. Use more samples only
  // during the two steep ramps. Never accumulate elapsed timer ticks.
  const ramp = phase === 'Pre-dawn' || phase === 'Sunset';
  const steps =
    phase === next
      ? 1
      : Math.min(
          ramp ? 18 : 6,
          Math.max(1, Math.floor((to - from) / (ramp ? 2 : 6))),
        );
  const step = Math.min(
    steps - 1,
    Math.floor(((at - from) * steps) / (to - from) + 1e-8),
  );
  const t = step / steps;
  const until = from + ((step + 1) * (to - from)) / steps;
  const wake = new Date(now);
  const target = Math.ceil(until * 60);
  wake.setHours(0, 0, target, 0);
  // setHours chooses the first instance of a repeated hour after DST ends.
  if (wake <= now)
    wake.setTime(now.getTime() + Math.max(1, target - seconds) * 1000);
  return {
    phase,
    paper: mix(a[0], b[0], t),
    sky: mix(a[1], b[1], t),
    glow: mix(a[2], b[2], t),
    wake: wake.getTime(),
  };
}

function luminance(hex: string) {
  const channel = (at: number) => {
    const x = parseInt(hex.slice(at, at + 2), 16) / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

export function solarPalette(
  sample: ReturnType<typeof solarSample>,
  config: ThemeModeConfig,
  previous?: {
    night: boolean;
    home: { paper: string; surface: string; soft: string };
  } | null,
) {
  const { paper, sky, glow, phase } = sample;
  const lum = luminance(paper);
  // Switch ink polarity at the black/white contrast crossover. Never tween
  // foreground through the background, even at the darkest part of dusk.
  const night = lum < 0.179;
  const base = night ? config.paletteDark : config.paletteLight;
  const neutral = night ? '#ffffff' : '#000000';
  const card = mix(paper, night ? '#415966' : '#ffffff', night ? 0.16 : 0.58);
  const soft = mix(paper, night ? '#32645c' : '#60bc9c', night ? 0.29 : 0.13);
  const ivory = mix(paper, night ? '#604529' : '#ffcf70', 0.18);
  // Keep all surfaces on the same side of the crossover. Near it, give
  // priority to text contrast over depth and separation by color.
  const surface = (color: string) => {
    const dark = luminance(color) < 0.179;
    return dark === night ? color : paper;
  };
  const home = {
    paper,
    surface: surface(card),
    soft: surface(soft),
    ivory: surface(ivory),
    line: mix(paper, neutral, night ? 0.17 : 0.13),
    ink: '',
    muted: '',
    accent: '',
    gold: '',
    bell: '',
  };
  const levels = [paper, home.surface, home.soft, home.ivory].map(luminance);
  // The new ink is applied at the start of a native paper transition.
  // Check it against both ends. Change polarity atomically at the crossover.
  const fadePaper = previous?.night === night;
  if (fadePaper)
    levels.push(
      ...[previous.home.paper, previous.home.surface, previous.home.soft].map(
        luminance,
      ),
    );
  const worst = night ? Math.max(...levels) : Math.min(...levels);
  const readable = (color: string) => {
    for (let i = 0; i < 10; i++) {
      const candidate = i ? mix(color, neutral, i / 10) : color;
      const value = luminance(candidate);
      if (
        night
          ? value + 0.05 >= 4.5 * (worst + 0.05)
          : worst + 0.05 >= 4.5 * (value + 0.05)
      )
        return candidate;
    }
    return neutral;
  };
  home.ink = readable(night ? '#eff7f5' : '#103e35');
  home.muted = readable(night ? '#b8c9c7' : '#526760');
  home.accent = readable(night ? '#98e0c4' : '#076551');
  home.gold = readable(night ? '#f5ce82' : '#895816');
  home.bell = home.muted;
  const colors = {
    ...base,
    surface: paper,
    surfaceContainerLow: home.surface,
    surfaceContainerLowest: home.surface,
    surfaceContainer: home.soft,
    surfaceContainerHighest: home.ivory,
    outlineVariant: home.line,
    outline: home.muted,
    onSurface: home.ink,
    onSurfaceVariant: home.muted,
    primary: readable(base.primary),
    onPrimary: paper,
    secondary: readable(base.secondary),
    tertiary: readable(base.tertiary),
    error: readable(base.error),
    onSecondaryContainer: night ? '#fff8e1' : '#493600',
  };
  const reader = { ...home, body: home.ink, trim: mix(paper, home.gold, 0.55) };
  const header = {
    backgroundColor: sky,
    backgroundImage: `linear-gradient(to bottom, ${sky}, ${mix(
      sky,
      '#0a4340',
      0.45,
    )} 54%, #052629 90%)`,
  };
  return { night, home, colors, reader, header, sky, glow, phase, fadePaper };
}
export type SolarPalette = ReturnType<typeof solarPalette>;

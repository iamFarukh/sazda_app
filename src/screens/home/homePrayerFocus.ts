import type { PrayerMark } from '../../store/prayerTrackerStore';
import { prayerDisplayLabel } from '../../utils/prayerDisplayLabel';
import {
  formatTime12h,
  type DailyPrayerName,
  type PrayerHeroState,
} from '../../utils/prayerSchedule';

export type PrayerPreview = { name: DailyPrayerName; time: string };

// The large clock can show a start that has passed. The countdown always
// points forward, even when the user changes the prayer log or previews a time.
export function homePrayerFocus(
  hero: PrayerHeroState,
  mark?: PrayerMark,
  preview?: PrayerPreview,
) {
  if (preview) {
    return {
      selected: preview.name,
      name: prayerDisplayLabel(preview.name),
      label: 'Today',
      time: preview.time,
    };
  }
  const nextName = prayerDisplayLabel(hero.countdownTargetName);
  const nextTime = formatTime12h(hero.nextPrayerAt);
  const elapsed =
    hero.nextPrayerAt.getTime() -
    hero.countdownMs -
    hero.currentPeriodStart.getTime();
  // Keep the new prayer prominent briefly. Preserve Fajr’s actual end and
  // tonight’s unlogged Isha instead of making tomorrow look like today.
  if (
    hero.currentSalahRow &&
    !mark &&
    (elapsed < 5 * 60000 ||
      hero.currentSalahRow === 'Fajr' ||
      hero.currentSalahRow === 'Isha')
  ) {
    return {
      selected: hero.currentSalahRow,
      name: prayerDisplayLabel(hero.currentSalahRow),
      label: 'Started at',
      time: formatTime12h(hero.currentPeriodStart),
      upcoming: `${nextName}${hero.nextDay ? ' tomorrow' : ''} at ${nextTime}`,
    };
  }
  return {
    selected: hero.nextDay
      ? undefined
      : hero.countdownTargetRow === 'Sunrise'
      ? ('Fajr' as const)
      : hero.countdownTargetRow,
    name: nextName,
    label:
      hero.countdownTargetRow === 'Sunrise'
        ? 'Fajr ends'
        : hero.nextDay
        ? 'Tomorrow'
        : 'Next prayer',
    time: nextTime,
  };
}

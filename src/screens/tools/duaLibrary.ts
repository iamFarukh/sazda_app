import { DAILY_DUAS, type DailyDua, type DuaTopic } from '../../data/dailyDuas';

export type DuaFilter = 'All' | 'Saved' | DuaTopic;

function normalize(value: string) {
  return value
    .normalize('NFD')
    .toLowerCase()
    .replace(/[\u0640\u064b-\u065f\u0670\u093c]/g, '')
    .replace(/[ٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/[-،.]/g, ' ');
}

const keywords: Record<string, string> = {
  'new-clothes': 'clothes wearing dress',
  'before-food': 'meal food bismillah',
  'after-food': 'meal food gratitude',
  'forgot-food': 'meal food eating',
  'before-sleep': 'bedtime night',
  'wake-up': 'morning wake',
  'enter-bathroom': 'toilet restroom',
  'leave-bathroom': 'toilet restroom',
  'enter-mosque': 'mosque',
  'leave-mosque': 'mosque',
  travel: 'traveling riding vehicle',
  distress: 'worry anxiety',
  mirror: 'mirror manners',
  ease: 'Musa speech',
  provision: 'Musa rizq',
  ayyub: 'Ayyub sickness healing',
  yunus: 'distress',
  children: 'Zakariya',
  repentance: 'Adam',
  pardon: 'Ramadan forgiveness',
};
const index = DAILY_DUAS.map(d =>
  normalize(
    [
      d.title,
      d.topic,
      d.arabic,
      d.transliteration,
      d.meaning,
      d.source,
      keywords[d.id],
    ].join(' '),
  ),
);

export function searchDuas(query: string) {
  const terms = normalize(query).trim().split(/\s+/);
  return DAILY_DUAS.filter((_, i) =>
    terms.every(word => index[i].includes(word)),
  );
}

export function filterDuas(filter: DuaFilter, saved: ReadonlySet<string>) {
  if (filter === 'All') return DAILY_DUAS;
  return DAILY_DUAS.filter(d =>
    filter === 'Saved'
      ? saved.has(d.id)
      : filter === 'Quran'
      ? d.source.startsWith('Quran ')
      : d.topic === filter,
  );
}

// A local calendar day, unaffected by DST and consistent without a network.
const featured = DAILY_DUAS.filter(
  d => d.topic === 'Quran' || (d.topic === 'Heart' && !d.note),
);
export function duaOfDay(date: Date): DailyDua {
  const day =
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
  return featured[
    ((day % featured.length) + featured.length) % featured.length
  ];
}

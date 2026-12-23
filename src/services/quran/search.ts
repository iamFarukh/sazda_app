import { SURAH_AYAH_COUNTS } from '../../data/surahAyahCounts';
import type { QuranApiSurah } from '../quranApi';

export function parseAyahReference(input: string) {
  const match = /^(\d+)\s*:\s*(\d+)$/.exec(input.trim());
  if (!match) return null;
  const surah = Number(match[1]);
  const ayah = Number(match[2]);
  if (ayah >= 1 && ayah <= SURAH_AYAH_COUNTS[surah - 1]) return { surah, ayah };
  return null;
}

export function matchesSurah(surah: QuranApiSurah, input: string) {
  const q = input.trim().toLowerCase();
  if (q.includes(':')) return parseAyahReference(q)?.surah === surah.number;
  if (/^\d+$/.test(q)) return Number(q) === surah.number;
  return [surah.name, surah.englishName, surah.englishNameTranslation].some(s =>
    s.toLowerCase().includes(q),
  );
}

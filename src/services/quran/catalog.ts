import { useQuery } from '@tanstack/react-query';
import { SURAH_AYAH_COUNTS } from '../../data/surahAyahCounts';
import { fetchAllSurahs, type QuranApiSurah } from '../quranApi';
import { mmkv } from '../storage';

const catalogKey = 'quran-catalog-v1';
// A saved chapter must be reachable even after upgrading without connectivity.
const numberedSurahs: QuranApiSurah[] = SURAH_AYAH_COUNTS.map(
  (numberOfAyahs, i) => ({
    number: i + 1,
    name: '',
    englishName: `Surah ${i + 1}`,
    englishNameTranslation: '',
    numberOfAyahs,
    revelationType: '',
  }),
);

export function cachedCatalog(): QuranApiSurah[] {
  try {
    const cached = JSON.parse(mmkv.getString(catalogKey) ?? 'null');
    if (Array.isArray(cached) && cached.length === numberedSurahs.length)
      return cached;
  } catch {
    // Invalid metadata can be replaced independently of offline text.
  }
  return numberedSurahs;
}

export function useSurahCatalog() {
  return useQuery({
    queryKey: ['quran', 'surahs'],
    initialData: cachedCatalog,
    initialDataUpdatedAt: 0,
    queryFn: async () => {
      const rows = await fetchAllSurahs();
      if (rows.length !== numberedSurahs.length)
        throw new Error('Incomplete catalog');
      mmkv.set(catalogKey, JSON.stringify(rows));
      return rows;
    },
    retry: false,
    staleTime: 1000 * 60 * 60 * 24,
  });
}

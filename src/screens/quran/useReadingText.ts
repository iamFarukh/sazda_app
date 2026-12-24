import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { chapter } from '../../data/quran';
import catalog from '../../data/quran/catalog.json';
import { OFFLINE_QURAN_VERSION } from '../../services/offlineQuran/constants';
import {
  loadSurahReaderDataOfflineFirst,
  readOfflineSurahReaderRows,
} from '../../services/offlineQuran/reader';
import {
  fetchSurahTranslation,
  type QuranTranslation,
  type AyahReaderRow,
} from '../../services/quranApi';

function builtIn(surah: number) {
  const ayahs: AyahReaderRow[] = chapter(surah).map(([arabic], index) => ({
    arabic,
    numberInSurah: index + 1,
  }));
  return { surah: catalog[surah - 1], ayahs };
}

export function useReadingText(
  surah: number,
  language: QuranTranslation | null,
) {
  // First paint reads a local module. Disk is only needed for previous
  // downloads (including saved audio) and never gates the Arabic text.
  const original = useMemo(() => builtIn(surah), [surah]);
  const text = useQuery({
    queryKey: ['quran', 'reader', surah, OFFLINE_QURAN_VERSION],
    initialData: original,
    initialDataUpdatedAt: 0,
    queryFn: async () => {
      const saved = await readOfflineSurahReaderRows(surah);
      if (
        saved?.surah?.number !== surah ||
        saved.ayahs.length !== original.ayahs.length ||
        saved.ayahs.some((a, i) => a.numberInSurah !== i + 1)
      )
        return original;
      return {
        ...original,
        ayahs: original.ayahs.map((a, i) => ({
          ...saved.ayahs[i],
          arabic: a.arabic,
        })),
      };
    },
    networkMode: 'always',
    retry: false,
    staleTime: 6 * 60 * 60 * 1000,
  });
  const stored = useMemo(() => {
    if (!language) return;
    const result: Record<number, string> = {};
    if (language === 'ur' || language === 'ur-Deva') {
      const column = language === 'ur' ? 1 : 2;
      chapter(surah).forEach((row, index) => {
        result[index + 1] = row[column];
      });
      return result;
    }
    for (const row of text.data.ayahs) {
      const value = language === 'hi' ? row.translationHindi : row.translation;
      if (!value) return;
      result[row.numberInSurah] = value;
    }
    return result;
  }, [surah, text.data, language]);
  const extra = useQuery({
    queryKey: ['quran', 'translation', surah, language, OFFLINE_QURAN_VERSION],
    enabled:
      (language === 'en' || language === 'hi') && !stored && !text.isFetching,
    queryFn: async () => {
      if (language !== 'en' && language !== 'hi')
        throw new Error('Select a downloadable translation');
      const data = await loadSurahReaderDataOfflineFirst(surah, language);
      const result: Record<number, string> = {};
      for (const row of data.ayahs) {
        const value =
          language === 'hi' ? row.translationHindi : row.translation;
        if (!value) {
          if (language === 'en') return fetchSurahTranslation(surah, 'en');
          throw new Error('Hindi translation unavailable');
        }
        result[row.numberInSurah] = value;
      }
      return result;
    },
    networkMode: 'always',
    retry: false,
    staleTime: Infinity,
  });
  const translations = stored ?? extra.data;
  return {
    text,
    translations,
    waiting: !!language && !translations && extra.isPending,
    failed: !!language && !translations && extra.isError,
    retryTranslation: extra.refetch,
  };
}

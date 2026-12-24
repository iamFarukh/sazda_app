import RNFS from 'react-native-fs';
import {
  fetchSurahReaderDataWithRetry,
  fetchSurahTranslation,
  type AyahReaderRow,
  type QuranTranslation,
} from '../quranApi';
import { getOfflineQuranRoot } from './paths';
import {
  isSurahFullyOffline,
  readManifest,
  isManifestVersionOk,
  isManifestEditionOk,
} from './manifest';
import { readSurahPayload } from './surahFile';
import { persistSurahOnDemandAfterFetch } from './persistOnDemand';
import { getCachedSurahReader, setCachedSurahReader } from './surahMemoryCache';

const hindiRequests = new Map<number, Promise<Record<number, string>>>();

function getHindiTranslation(surahNumber: number) {
  const existing = hindiRequests.get(surahNumber);
  if (existing) return existing;
  const request = fetchSurahTranslation(surahNumber, 'hi').finally(() => {
    hindiRequests.delete(surahNumber);
  });
  hindiRequests.set(surahNumber, request);
  return request;
}

async function includeHindiWhenRequested(
  surahNumber: number,
  data: { surah: import('../quranApi').QuranApiSurah; ayahs: AyahReaderRow[] },
  language: QuranTranslation,
) {
  if (language !== 'hi' || data.ayahs.every(a => !!a.translationHindi)) return data;
  try {
    const hindi = await getHindiTranslation(surahNumber);
    const merged = {
      ...data,
      ayahs: data.ayahs.map(a => ({
        ...a,
        translationHindi: hindi[a.numberInSurah],
      })),
    };
    setCachedSurahReader(surahNumber, merged);
    void persistSurahOnDemandAfterFetch(surahNumber, merged).catch(() => {});
    return merged;
  } catch {
    // Keep Arabic and English readable when the Hindi edition is unavailable.
    return data;
  }
}

function toFileUri(absPath: string): string {
  if (absPath.startsWith('file://')) return absPath;
  return `file://${absPath}`;
}

export async function loadSurahReaderDataOfflineFirst(
  surahNumber: number,
  language: QuranTranslation = 'en',
): Promise<{
  surah: import('../quranApi').QuranApiSurah;
  ayahs: AyahReaderRow[];
}> {
  const mem = getCachedSurahReader(surahNumber);
  if (mem) return includeHindiWhenRequested(surahNumber, mem, language);

  const manifest = await readManifest();
  if (isSurahFullyOffline(manifest, surahNumber)) {
    const local = await readOfflineSurahReaderRows(surahNumber);
    if (local) {
      setCachedSurahReader(surahNumber, local);
      return includeHindiWhenRequested(surahNumber, local, language);
    }
  }

  const fresh = await fetchSurahReaderDataWithRetry(surahNumber, {maxAttempts: 1});
  setCachedSurahReader(surahNumber, fresh);
  void persistSurahOnDemandAfterFetch(surahNumber, fresh).catch(() => {});
  return includeHindiWhenRequested(surahNumber, fresh, language);
}

export async function readOfflineSurahReaderRows(surahNumber: number): Promise<{
  surah: import('../quranApi').QuranApiSurah;
  ayahs: AyahReaderRow[];
} | null> {
  const manifest = await readManifest();
  if (!isSurahFullyOffline(manifest, surahNumber)) return null;
  const payload = await readSurahPayload(surahNumber);
  if (!payload?.surah || !payload.ayahs?.length) return null;

  const root = getOfflineQuranRoot();
  const ayahs: AyahReaderRow[] = [];
  for (const row of payload.ayahs) {
    let audioUrl: string | null | undefined = row.remoteAudioUrl ?? null;
    if (row.localAudioRel) {
      const abs = `${root}/${row.localAudioRel}`;
      const ok = await RNFS.exists(abs);
      if (ok) {
        audioUrl = toFileUri(abs);
      }
    }
    ayahs.push({
      numberInSurah: row.numberInSurah,
      arabic: row.arabic,
      translation: row.translation,
      translationHindi: row.translationHindi,
      audioUrl,
    });
  }
  return { surah: payload.surah, ayahs };
}

/** Public helper for UI: surah ready for offline-only read without hitting API. */
export async function canReadSurahOffline(surahNumber: number): Promise<boolean> {
  const m = await readManifest();
  return isSurahFullyOffline(m, surahNumber);
}

export type OfflineQuranHealth = {
  needsUpdate: boolean;
  reason: 'none' | 'version' | 'edition';
};

export async function getOfflineQuranHealth(): Promise<OfflineQuranHealth> {
  const m = await readManifest();
  if (!m) return { needsUpdate: false, reason: 'none' };
  if (!isManifestVersionOk(m)) return { needsUpdate: true, reason: 'version' };
  if (!isManifestEditionOk(m)) return { needsUpdate: true, reason: 'edition' };
  return { needsUpdate: false, reason: 'none' };
}

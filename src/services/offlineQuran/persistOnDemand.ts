import type { AyahReaderRow, QuranApiSurah } from '../quranApi';
import {
  OFFLINE_EDITION_AUDIO,
  OFFLINE_EDITION_TEXT,
  OFFLINE_QURAN_VERSION,
} from './constants';
import {
  createEmptyManifest,
  readManifest,
  writeManifest,
} from './manifest';
import { writeSurahPayload } from './surahFile';
import type { StoredAyahRow, SurahOfflinePayload } from './types';
import { validateSurahPayload } from './validatePayload';

/**
 * Save validated text for offline reading. Recitation is streamed independently.
 */
export async function persistSurahOnDemandAfterFetch(
  surahNumber: number,
  data: { surah: QuranApiSurah; ayahs: AyahReaderRow[] },
): Promise<void> {
  const storedAyahs: StoredAyahRow[] = data.ayahs.map(a => ({
    numberInSurah: a.numberInSurah,
    arabic: a.arabic,
    translation: a.translation,
    remoteAudioUrl: a.audioUrl ?? null,
    localAudioRel: null,
  }));

  const payload: SurahOfflinePayload = {
    surah: data.surah,
    ayahs: storedAyahs,
  };

  const v = validateSurahPayload(payload);
  if (!v.ok) return;

  await writeSurahPayload(surahNumber, payload);

  const m = (await readManifest()) ?? createEmptyManifest();
  m.version = OFFLINE_QURAN_VERSION;
  m.editionText = OFFLINE_EDITION_TEXT;
  m.editionAudio = OFFLINE_EDITION_AUDIO;
  m.surahs[String(surahNumber)] = {
    textComplete: true,
    audioComplete: false,
    expectedAyahs: data.surah.numberOfAyahs,
    ayahsWithAudio: 0,
  };
  await writeManifest(m);
}

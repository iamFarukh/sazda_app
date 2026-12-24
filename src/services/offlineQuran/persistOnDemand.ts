import type { AyahReaderRow, QuranApiSurah } from '../quranApi';
import {
  OFFLINE_EDITION_AUDIO,
  OFFLINE_EDITION_TEXT,
  OFFLINE_QURAN_VERSION,
} from './constants';
import { createEmptyManifest, readManifest, writeManifest } from './manifest';
import { readSurahPayload, writeSurahPayload } from './surahFile';
import type { StoredAyahRow, SurahOfflinePayload } from './types';
import { validateSurahPayload } from './validatePayload';

let pending = Promise.resolve();

export function persistSurahOnDemandAfterFetch(
  surahNumber: number,
  data: { surah: QuranApiSurah; ayahs: AyahReaderRow[] },
): Promise<void> {
  // Adjacent pages and additional editions can arrive together. Serialize
  // read-modify-write updates so a later save cannot discard a chapter.
  const save = pending.then(() => persistChapter(surahNumber, data));
  pending = save.catch(() => {});
  return save;
}

async function persistChapter(
  surahNumber: number,
  data: { surah: QuranApiSurah; ayahs: AyahReaderRow[] },
): Promise<void> {
  const local = await readSurahPayload(surahNumber);
  const previous =
    local?.surah?.number === surahNumber && validateSurahPayload(local).ok
      ? local
      : null;
  const saved = new Map(previous?.ayahs?.map(row => [row.numberInSurah, row]));
  const storedAyahs: StoredAyahRow[] = data.ayahs.map(a => ({
    numberInSurah: a.numberInSurah,
    arabic: a.arabic,
    translation: a.translation ?? saved.get(a.numberInSurah)?.translation,
    translationHindi:
      a.translationHindi ?? saved.get(a.numberInSurah)?.translationHindi,
    remoteAudioUrl:
      saved.get(a.numberInSurah)?.remoteAudioUrl ??
      (a.audioUrl?.startsWith('file://') ? null : a.audioUrl ?? null),
    localAudioRel: saved.get(a.numberInSurah)?.localAudioRel ?? null,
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
  const entry = m.surahs[String(surahNumber)];
  m.surahs[String(surahNumber)] = {
    textComplete: true,
    audioComplete: previous ? entry?.audioComplete ?? false : false,
    expectedAyahs: data.surah.numberOfAyahs,
    ayahsWithAudio: previous ? entry?.ayahsWithAudio ?? 0 : 0,
  };
  await writeManifest(m);
}

import type { QuranApiSurah } from '../quranApi';

export type SurahOfflineEntry = {
  /** Arabic and English text stored and validated; Hindi is added when available. */
  textComplete: boolean;
  /** Only true for saved audio files. Streaming metadata does not count. */
  audioComplete: boolean;
  expectedAyahs: number;
  ayahsWithAudio: number;
};

export type OfflineQuranManifest = {
  version: number;
  editionText: string;
  editionAudio: string;
  updatedAt: number;
  /** Keys "1" … "114" */
  surahs: Record<string, SurahOfflineEntry>;
};

export type StoredAyahRow = {
  numberInSurah: number;
  arabic: string;
  /** Saheeh International. `translation` remains for older saved files. */
  translation?: string;
  /** Optional Hindi edition, added without invalidating existing offline text. */
  translationHindi?: string;
  remoteAudioUrl?: string | null;
  /** Relative to offline root, e.g. audio/001/005.mp3 */
  localAudioRel?: string | null;
};

export type SurahOfflinePayload = {
  surah: QuranApiSurah;
  ayahs: StoredAyahRow[];
};

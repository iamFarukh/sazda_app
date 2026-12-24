import axios from 'axios';
import { SURAH_AYAH_COUNTS } from '../data/surahAyahCounts';

const client = axios.create({
  baseURL: 'https://api.alquran.cloud/v1',
  timeout: 10_000,
});

export type QuranApiSurah = {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: string;
};

export type QuranApiAyah = {
  number: number;
  text: string;
  numberInSurah: number;
  juz?: number;
  page?: number;
  audio?: string;
};

/** One row for the reader: Arabic, available translations, and ayah audio URL. */
export type AyahReaderRow = {
  numberInSurah: number;
  arabic: string;
  /** Saheeh International, retained as the legacy translation field. */
  translation?: string;
  /** Hindi translation by Suhel Farooq Khan and Saifur Rahman Nadwi. */
  translationHindi?: string;
  audioUrl?: string | null;
};

export type QuranTranslation = 'en' | 'hi' | 'ur' | 'ur-Deva';

export const QURAN_TRANSLATION_EDITIONS: Record<'en' | 'hi', string> = {
  en: 'en.sahih',
  hi: 'hi.hindi',
};

export const QURAN_TRANSLATION_CREDITS: Record<QuranTranslation, string> = {
  ur: 'Kanzul Iman · Imam Ahmad Raza Khan',
  'ur-Deva': 'Kanzul Iman · Automatic script conversion, unverified. Check the Urdu original.',
  en: 'Saheeh International',
  hi: 'AlQuran Cloud · Suhel Farooq Khan and Saifur Rahman Nadwi',
};

type SurahListResponse = { data: QuranApiSurah[] };
type SurahDetailResponse = { data: QuranApiSurah & { ayahs: QuranApiAyah[] } };
type EditionSurah = QuranApiSurah & {
  ayahs: QuranApiAyah[];
  edition: { identifier: string };
};

export async function fetchAllSurahs(): Promise<QuranApiSurah[]> {
  const { data } = await client.get<SurahListResponse>('/surah');
  if (!Array.isArray(data.data)) {
    throw new Error('Invalid surah list response');
  }
  return data.data;
}
export async function fetchSurahAyahs(surahNumber: number): Promise<{
  surah: QuranApiSurah;
  ayahs: QuranApiAyah[];
}> {
  const { data } = await client.get<SurahDetailResponse>(`/surah/${surahNumber}/quran-uthmani`);
  const payload = data.data;
  const { ayahs, ...surah } = payload;
  if (!ayahs?.length) {
    throw new Error('No ayahs in response');
  }
  return { surah, ayahs };
}

// Recitation is optional. Never gate reading or offline downloads on this request.
export async function fetchRecitationUrls(surahNumber: number): Promise<Record<number, string>> {
  const { data } = await client.get<SurahDetailResponse>(
    `/surah/${surahNumber}/ar.alafasy`, { timeout: 7000 },
  );
  const urls: Record<number, string> = {};
  for (const row of data.data.ayahs) {
    if (row.audio) urls[row.numberInSurah] = row.audio;
  }
  if (!Object.keys(urls).length) throw new Error('No recitation available');
  return urls;
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Fetches surah reader data with exponential backoff (offline download + on-demand open).
 */
export async function fetchSurahReaderDataWithRetry(
  surahNumber: number,
  opts?: { maxAttempts?: number },
): Promise<{
  surah: QuranApiSurah;
  ayahs: AyahReaderRow[];
}> {
  const maxAttempts = opts?.maxAttempts ?? 2;
  let last: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      return await fetchSurahReaderData(surahNumber);
    } catch (e) {
      last = e;
      const backoff = Math.min(8000, 400 * 2 ** attempt);
      if (attempt + 1 < maxAttempts) await sleep(backoff);
    }
  }
  throw last instanceof Error ? last : new Error('fetchSurahReaderData failed');
}

export async function fetchSurahReaderData(surahNumber: number): Promise<{
  surah: QuranApiSurah;
  ayahs: AyahReaderRow[];
}> {
  const editionsRes = await client.get<{data: EditionSurah[]}>(
    `/surah/${surahNumber}/editions/quran-uthmani,en.sahih`,
  );
  const editions = editionsRes.data.data;
  const arabicEdition = editions.find(e => e.edition.identifier === 'quran-uthmani');
  const enEdition = editions.find(e => e.edition.identifier === 'en.sahih');
  if (!arabicEdition?.ayahs?.length) {
    throw new Error('Arabic text missing');
  }

  const arAyahs = arabicEdition.ayahs;
  const surah: QuranApiSurah = {
    number: arabicEdition.number,
    name: arabicEdition.name,
    englishName: arabicEdition.englishName,
    englishNameTranslation: arabicEdition.englishNameTranslation,
    numberOfAyahs: arabicEdition.numberOfAyahs,
    revelationType: arabicEdition.revelationType,
  };

  const enByNum = new Map<number, string>();
  enEdition?.ayahs?.forEach(a => {
    enByNum.set(a.numberInSurah, a.text?.trim() ?? '');
  });
  const ayahs: AyahReaderRow[] = arAyahs.map(a => ({
    numberInSurah: a.numberInSurah,
    arabic: a.text.trim(),
    translation: enByNum.get(a.numberInSurah),
  }));

  return { surah, ayahs };
}

/** Fetch one translation edition for a surah, used to upgrade older offline files. */
export async function fetchSurahTranslation(
  surahNumber: number,
  language: 'en' | 'hi',
): Promise<Record<number, string>> {
  const edition = QURAN_TRANSLATION_EDITIONS[language];
  const { data } = await client.get<{ data: EditionSurah }>(
    `/surah/${surahNumber}/${edition}`,
  );
  const chapter = data.data;
  const count = SURAH_AYAH_COUNTS[surahNumber - 1];
  if (
    chapter?.number !== surahNumber ||
    chapter.edition?.identifier !== edition ||
    chapter.ayahs?.length !== count
  ) throw new Error('Unexpected translation edition or verse count');
  const result: Record<number, string> = {};
  for (const row of chapter.ayahs) {
    const n = row.numberInSurah;
    const value = row.text?.trim();
    if (!value || !Number.isInteger(n) || n < 1 || n > count || result[n]) {
      throw new Error('Invalid translation verse');
    }
    result[n] = value;
  }
  return result;
}

export type AyahTafsirResult = {
  text: string;
  editionName: string;
  editionIdentifier: string;
};

/** Arabic tafsir (King Fahad Quran Complex — al-Muyassar). */
export async function fetchAyahTafsir(
  surahNumber: number,
  ayahNumber: number,
  editionId: string = 'ar.muyassar',
): Promise<AyahTafsirResult> {
  const { data } = await client.get<{
    data: {
      text: string;
      surah: { number: number };
      numberInSurah: number;
      edition: { identifier: string; englishName?: string; name?: string };
    }[];
  }>(`/ayah/${surahNumber}:${ayahNumber}/editions/${editionId}`);

  const row = data.data?.[0];
  if (
    !row?.text?.trim() ||
    row.edition?.identifier !== editionId ||
    row.surah?.number !== surahNumber ||
    row.numberInSurah !== ayahNumber
  ) {
    throw new Error('Tafsir not available');
  }
  return {
    text: row.text.trim(),
    editionName: row.edition.englishName ?? row.edition.name ?? editionId,
    editionIdentifier: row.edition.identifier,
  };
}

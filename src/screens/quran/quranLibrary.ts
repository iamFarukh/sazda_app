import { JUZ_START, juzForAyah } from '../../data/juzBoundaries';
import { parseAyahReference } from '../../services/quran/search';
import type { QuranApiSurah } from '../../services/quranApi';
import type {
  LastRead,
  QuranBookmark,
  RecentSurah,
} from '../../store/quranProgressStore';

export const sections = ['Surahs', 'Juz', 'Recent', 'Saved'] as const;
export type Section = (typeof sections)[number];

export type ReadingRow = {
  key: string;
  number: number;
  surah: number;
  ayah: number;
  title: string;
  detail: string;
  arabic: string;
  saved: boolean;
};

// Keep the original Uthmani title for display, including multi-word names.
// Fold marks and transliteration variants only in the local search index.
function fold(text: string) {
  return text
    .toLowerCase()
    .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06edـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/[\s’‘'\-._]/g, '')
    .replace(/aa/g, 'a')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/ah$/, 'a');
}

export function arabicTitle(name: string) {
  const words = name.trim().split(/\s+/);
  if (words.length > 1 && fold(words[0]) === 'سورة') words.shift();
  return words.join(' ');
}

function searchValue(input: string) {
  return input
    .trim()
    .toLowerCase()
    .replace(/[٠-٩۰-۹]/g, n => String(n.charCodeAt(0) % 16));
}

export function quranLibrary(
  catalog: QuranApiSurah[],
  last: LastRead | null,
  recent: RecentSurah[],
  bookmarks: QuranBookmark[],
) {
  const byNumber = new Map(catalog.map(s => [s.number, s]));
  const valid = (number: number, ayah: number) =>
    Number.isInteger(ayah) &&
    ayah >= 1 &&
    ayah <= (byNumber.get(number)?.numberOfAyahs ?? 0);
  const resume = last && valid(last.surahNumber, last.ayahNumber) ? last : null;
  const positions = new Map(recent.map(r => [r.surahNumber, r.lastReadAyah]));
  if (resume) positions.set(resume.surahNumber, resume.ayahNumber);
  const saved = new Set(bookmarks.map(b => b.surahNumber));
  // Normalising hundreds of titles is only needed for a text search.
  let index: { s: QuranApiSurah; terms: string[] }[] | undefined;
  const chapter = (s: QuranApiSurah, exact?: number): ReadingRow => {
    const position = positions.get(s.number) ?? 1;
    const ayah = exact ?? (valid(s.number, position) ? position : 1);
    return {
      key: String(s.number),
      number: s.number,
      surah: s.number,
      ayah,
      title: s.englishName,
      arabic: arabicTitle(s.name),
      saved: saved.has(s.number),
      detail: exact
        ? `Ayah ${exact}  ·  Para ${juzForAyah(s.number, exact)}`
        : [s.englishNameTranslation, `${s.numberOfAyahs} ayahs`]
            .filter(Boolean)
            .join('  ·  '),
    };
  };
  const juz = JUZ_START.map(j => {
    const s = byNumber.get(j.surah)!;
    return {
      ...chapter(s, j.ayah),
      key: 'j' + j.juz,
      number: j.juz,
      title: 'Para ' + j.juz,
      detail: `${s.englishName}  ·  Ayah ${j.ayah}`,
      saved: false,
    };
  });
  const rows: Record<Section, ReadingRow[]> = {
    Surahs: catalog.map(s => chapter(s)),
    Juz: juz,
    Recent: recent.flatMap(r => {
      const s = byNumber.get(r.surahNumber);
      const pos = positions.get(r.surahNumber);
      return s && pos && valid(s.number, pos) ? [chapter(s, pos)] : [];
    }),
    Saved: bookmarks.flatMap(b => {
      const s = byNumber.get(b.surahNumber);
      if (!s || !valid(b.surahNumber, b.ayahNumber)) return [];
      return [
        { ...chapter(s, b.ayahNumber), key: `b${s.number}:${b.ayahNumber}` },
      ];
    }),
  };
  const search = (input: string): ReadingRow[] => {
    const q = searchValue(input).replace(/^surah\s+/, '');
    if (!q) return rows.Surahs.filter(r => [1, 2, 18, 36].includes(r.surah));
    const part = /^(?:para|juz|جزء)\s*(\d*)$/.exec(q);
    if (part)
      return part[1] ? juz.filter(j => j.number === Number(part[1])) : juz;
    if (q.includes(':')) {
      const ref = parseAyahReference(q);
      return ref ? [chapter(byNumber.get(ref.surah)!, ref.ayah)] : [];
    }
    if (/^\d+$/.test(q)) return rows.Surahs.filter(r => r.number === Number(q));
    const term = fold(q);
    if (!term) return [];
    index ??= catalog.map(s => ({
      s,
      terms: [s.name, s.englishName, s.englishNameTranslation].map(fold),
    }));
    return index
      .filter(item => item.terms.some(t => t.includes(term)))
      .map(({ s }) => chapter(s));
  };
  const surah = byNumber.get(resume?.surahNumber ?? 1)!;
  return { rows, search, resume, surah, ayah: resume?.ayahNumber ?? 1 };
}

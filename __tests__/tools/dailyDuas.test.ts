import { DAILY_DUAS, DUA_TOPICS } from '../../src/data/dailyDuas';
import { chapter } from '../../src/data/quran';
import {
  duaOfDay,
  filterDuas,
  searchDuas,
} from '../../src/screens/tools/duaLibrary';

test('all 40 offline duas have unique keys, sources and separate writing systems', () => {
  expect(new Set(DAILY_DUAS.map(item => item.id)).size).toBe(40);
  expect(DAILY_DUAS).toHaveLength(40);
  for (const item of DAILY_DUAS) {
    expect(item.arabic).toMatch(/^[\u0600-\u06ff ]+$/u);
    expect(item.transliteration).toMatch(/^[\u0900-\u097f ।]+$/u);
    expect(item.meaning).toMatch(/[\u0900-\u097f]/u);
    expect(item.source).toMatch(/\d/);
    expect(item.title.trim()).toBeTruthy();
  }
  for (const topic of DUA_TOPICS)
    expect(filterDuas(topic, new Set()).length).toBeGreaterThan(0);
});

// Compare consonants, allowing known spelling differences between the
// Uthmani mushaf and the simpler script in this collection.
function arabic(text: string) {
  return text
    .replace(/[ٱأإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/[\u0640\u064b-\u065f\u0670\u06d6-\u06ed]/g, '')
    .replace(/ +/g, ' ')
    .trim();
}
const quran = filterDuas('Quran', new Set());
test.each(quran)(
  '$id matches the end of $source in the bundled mushaf',
  item => {
    const [surah, start, end] = item.source.match(/\d+/g)!.map(Number);
    const verses = chapter(surah)
      .slice(start - 1, end ?? start)
      .map(v => v[0])
      .join(' ');
    const standard = arabic(verses)
      .replace(/ءا/g, 'ا')
      .replace(/سبحن/g, 'سبحان')
      .replace('الظلمين', 'الظالمين')
      .replace('الرحمين', 'الراحمين')
      .replace('الخسرين', 'الخاسرين')
      .replace('الصلوة', 'الصلاة')
      .replace('ولولدي', 'ولوالدي')
      .replace('ازوجنا', 'ازواجنا')
      .replace('وذريتنا', 'وذرياتنا');
    expect(standard.endsWith(arabic(item.arabic))).toBe(true);
  },
);

test('offline search matches titles, meanings, unvowelled Arabic and references', () => {
  const ids = (value: string) => searchDuas(value).map(d => d.id);
  expect(ids(' parents ')).toEqual(['parents', 'believers']);
  expect(ids('माँ बाप')).toContain('parents');
  expect(ids('رب زدني علما')).toEqual(['increase']);
  expect(ids('QURAN 2:201')).toEqual(['worlds']);
  expect(ids('clothes')).toEqual(['new-clothes']);
  expect(ids('mirror')).toEqual(['mirror']);
  expect(ids('nonexistent')).toEqual([]);
  expect(searchDuas('')).toEqual(DAILY_DUAS);
});

test('removing a bookmark cannot change an open reading sequence', () => {
  const saved = new Set(['wake-up', 'parents']);
  const reading = filterDuas('Saved', saved);
  saved.delete('wake-up');
  expect(reading.map(d => d.id)).toEqual(['wake-up', 'parents']);
  expect(filterDuas('Saved', saved).map(d => d.id)).toEqual(['parents']);
});

test('the daily choice follows local calendar days and excludes flagged narrations', () => {
  for (let i = 1; i < 40; i++) {
    const today = duaOfDay(new Date(2026, 11, i, 0, 0));
    expect(today).toBe(duaOfDay(new Date(2026, 11, i, 23, 59)));
    expect(today.note).toBeUndefined();
    expect(today).not.toBe(duaOfDay(new Date(2026, 11, i + 1)));
  }
});

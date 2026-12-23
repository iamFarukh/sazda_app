import { openingText, pickerStart } from '../../src/screens/quran/readerLayout';
import { SURAH_AYAH_COUNTS } from '../../src/data/surahAyahCounts';

const opening = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';
const verse = 'الٓمٓ';
const combined = opening + ' ' + verse;
test('the opening is typeset separately without changing the source marks', () => {
  expect(openingText(2, 1, combined)).toEqual({ opening, verse });
  expect(openingText(2, 1, opening + '\n' + verse)).toEqual({ opening, verse });
});
test('no inserted, duplicated or stripped opening on other verses or partial matches', () => {
  for (const [s, n, text] of [
    [1, 1, opening],
    [1, 1, combined],
    [9, 1, combined],
    [27, 30, combined],
    [2, 1, verse],
    [2, 1, opening],
    [2, 1, 'a b c d e'],
  ] as const) {
    expect(openingText(s, n, text)).toBeNull();
  }
});
test('the selected ayah is on the visible page for every chapter and grid size', () => {
  let misses = 0;
  for (const perRow of [3, 5, 7])
    for (const size of [1, 3, 8]) {
      for (const count of SURAH_AYAH_COUNTS) {
        const rows = Math.ceil(count / perRow);
        for (let n = 1; n <= count; n++) {
          const start = pickerStart(n, perRow, rows, size);
          if (start < 0 || n <= start * perRow || n > (start + size) * perRow)
            misses++;
        }
      }
    }
  expect(misses).toBe(0);
});

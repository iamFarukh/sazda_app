import { cachedCatalog } from '../../src/services/quran/catalog';
import { JUZ_START } from '../../src/data/juzBoundaries';
import { arabicTitle, quranLibrary } from '../../src/screens/quran/quranLibrary';

const catalog = cachedCatalog();
const chapters = catalog.map(s =>
  s.number === 2
    ? {
        ...s,
        name: 'سُورَةُ ٱلْبَقَرَةِ',
        englishName: 'Al-Baqara',
        englishNameTranslation: 'The Cow',
      }
    : s,
);
const last = { surahNumber: 2, ayahNumber: 152, updatedAt: 20 };
const recent = [{ surahNumber: 2, lastReadAyah: 8, updatedAt: 10 }];
const bookmark = { surahNumber: 2, ayahNumber: 255, createdAt: 1 };

test('a new reader can open all chapters and each Juz from the numbered offline catalog', () => {
  const library = quranLibrary(catalog, null, [], []);
  expect(library.resume).toBeNull();
  expect(library.surah.number).toBe(1);
  expect(library.ayah).toBe(1);
  expect(library.rows.Surahs).toHaveLength(114);
  expect(library.rows.Saved).toEqual([]);
  expect(library.rows.Recent).toEqual([]);
  expect(
    library.rows.Juz.map(r => ({
      juz: r.number,
      surah: r.surah,
      ayah: r.ayah,
    })),
  ).toEqual(JUZ_START);
});

test('the latest position, saved ayah, typed reference and start of a Juz remain independent', () => {
  const library = quranLibrary(chapters, last, recent, [
    bookmark,
    { ...bookmark, ayahNumber: 286 },
  ]);
  expect(library.ayah).toBe(152);
  expect(library.rows.Surahs[1]).toMatchObject({ ayah: 152, saved: true });
  expect(library.rows.Recent[0]).toMatchObject({
    ayah: 152,
    detail: 'Ayah 152  ·  Para 2',
  });
  expect(library.rows.Saved.map(s => s.ayah)).toEqual([255, 286]);
  expect(library.search('2:1')[0]).toMatchObject({ surah: 2, ayah: 1 });
  expect(library.search('juz 2')[0]).toMatchObject({ surah: 2, ayah: 142 });
  expect(library.search('Para 2')).toEqual(library.search('juz 2'));
  expect(library.rows.Juz[1].title).toBe('Para 2');
  expect(library.search('جزء ٣')[0]).toMatchObject({ surah: 2, ayah: 252 });
  expect(library.ayah).toBe(152);
});

test('Arabic and Latin searches preserve the original titles', () => {
  const { search } = quranLibrary(chapters, last, recent, []);
  for (const query of [
    'البقرة',
    'ٱلْبَقَرَةِ',
    'Surah 2',
    'Al Baqarah',
    'cow',
    'البقر',
    '۲',
  ]) {
    expect(search(query)).toMatchObject([
      { surah: 2, ayah: 152, arabic: 'ٱلْبَقَرَةِ' },
    ]);
  }
  for (const query of ['2 : 255', '٢:٢٥٥', '۲:۲۵۵'])
    expect(search(query)).toMatchObject([{ surah: 2, ayah: 255 }]);
  expect(arabicTitle('سُورَةُ آلِ عِمْرَانَ')).toBe('آلِ عِمْرَانَ');
  expect(arabicTitle('آلِ عِمْرَانَ')).toBe('آلِ عِمْرَانَ');
});

test('impossible targets cannot become resume actions or search hits', () => {
  const library = quranLibrary(
    chapters,
    { ...last, ayahNumber: 287 },
    [{ ...recent[0], lastReadAyah: 0 }],
    [{ ...bookmark, surahNumber: 122 }],
  );
  expect(library.resume).toBeNull();
  expect(library.rows.Surahs[1].ayah).toBe(1);
  expect(library.rows.Saved).toHaveLength(0);
  expect(library.rows.Recent).toHaveLength(0);
  for (const query of [
    '0',
    '2:0',
    '2:287',
    '115:1',
    'Juz 31',
    'juz 0',
    '2:',
    '-',
  ])
    expect(library.search(query)).toEqual([]);
});

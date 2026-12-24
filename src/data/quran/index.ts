// Keep the three texts aligned by surah and number in surah. Metro loads
// only the requested group. No model or network is used while reading.
type Line = readonly [arabic: string, urdu: string, devanagariDraft: string];
export function chapter(surah: number): readonly Line[] {
  if (!Number.isInteger(surah) || surah < 1)
    throw new RangeError('Invalid surah');
  if (surah <= 3) return require('./part1.json')[surah];
  if (surah <= 6) return require('./part2.json')[surah];
  if (surah <= 10) return require('./part3.json')[surah];
  if (surah <= 16) return require('./part4.json')[surah];
  if (surah <= 20) return require('./part5.json')[surah];
  if (surah <= 26) return require('./part6.json')[surah];
  if (surah <= 34) return require('./part7.json')[surah];
  if (surah <= 39) return require('./part8.json')[surah];
  if (surah <= 47) return require('./part9.json')[surah];
  if (surah <= 56) return require('./part10.json')[surah];
  if (surah <= 74) return require('./part11.json')[surah];
  if (surah <= 89) return require('./part12.json')[surah];
  if (surah <= 114) return require('./part13.json')[surah];
  throw new RangeError('Invalid surah');
}

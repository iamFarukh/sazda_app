// The Uthmani edition can include an opening in the first ayah's text.
// Use normalization only for matching. Render the original characters,
// including all marks, and never synthesize a missing opening.
export function openingText(surah: number, ayah: number, text: string) {
  if (ayah !== 1 || surah === 1 || surah === 9) return null;
  const parts = /^(\S+\s+\S+\s+\S+\s+\S+)(\s+)([\s\S]+)$/.exec(text);
  if (!parts) return null;
  const plain = parts[1]
    .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06edـ]/g, '')
    .replace(/ٱ/g, 'ا')
    .replace(/\s+/g, ' ');
  if (plain !== 'بسم الله الرحمن الرحيم') return null;
  return { opening: parts[1], verse: parts[3] };
}

// The sheet is initially measured at full-screen height. Cap the starting
// row to the final visible page, including in landscape and split view.
export function pickerStart(
  ayah: number,
  columns: number,
  rows: number,
  visibleRows: number,
) {
  const selected = Math.floor((ayah - 1) / columns);
  const above = Math.min(2, Math.floor(visibleRows / 2));
  return Math.max(0, Math.min(rows - visibleRows, selected - above));
}

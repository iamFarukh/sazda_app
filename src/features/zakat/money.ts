/** Integer paise throughout. Never accept a valid-looking prefix of an invalid amount. */
export const ZAKAT_RATE = 0.025;
const amountPattern =
  /^(?:\d+|\d{1,2}(?:,\d{2})*,\d{3}|\d{1,3}(?:,\d{3})+)?(?:\.\d{0,2})?$/;

export function parsePaise(raw: string): number | null {
  const value = raw.trim().replace(/^₹\s*/, '');
  if (!amountPattern.test(value) || !/\d/.test(value)) return null;
  const [whole, fraction = ''] = value.replace(/,/g, '').split('.');
  const paise = Number(whole + fraction.padEnd(2, '0'));
  return Number.isSafeInteger(paise) ? paise : null;
}

export function paiseInput(paise: number): string {
  const digits = String(paise).padStart(3, '0');
  return (
    digits.slice(0, -2) + (digits.endsWith('00') ? '' : '.' + digits.slice(-2))
  );
}

export function formatInrPaise(paise: number): string {
  if (!Number.isSafeInteger(paise)) return '—';
  const [whole, fraction] = paiseInput(Math.abs(paise)).split('.');
  const head = whole.slice(0, -3);
  const grouped = head
    ? head.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + whole.slice(-3)
    : whole;
  return (paise < 0 ? '−₹' : '₹') + grouped + (fraction ? '.' + fraction : '');
}

export function rupeesToPaise(rupees: number): number {
  const paise = Math.round(rupees * 100);
  return Number.isSafeInteger(paise) && paise >= 0 ? paise : 0;
}
export function paiseToRupees(paise: number) {
  return paise / 100;
}
export function parseRupeesInput(raw: string): number | null {
  const paise = parsePaise(raw);
  return paise === null ? null : paiseToRupees(paise);
}

export function estimateZakat(
  assets: number[],
  deductions: number,
  nisab: number | null,
) {
  if (
    !assets.length ||
    [...assets, deductions, nisab ?? 0].some(
      value => !Number.isSafeInteger(value) || value < 0,
    )
  )
    return null;
  const gross = assets.reduce((sum, value) => sum + value, 0);
  if (!Number.isSafeInteger(gross)) return null;
  const net = Math.max(0, gross - deductions);
  const below = nisab !== null && net < nisab;
  // 2.5% is one fortieth. Round only once, to the nearest paise.
  return { gross, net, below, due: below ? 0 : Math.round(net / 40) };
}

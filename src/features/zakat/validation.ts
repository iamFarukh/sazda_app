import dayjs from 'dayjs';
import type { ZakatCycle, ZakatPayment } from './types';
import { validateCycleTotalPaise, validatePaymentAmountPaise } from './derive';
import { PAYMENT_CATEGORIES } from './uiLabels';

export const localDate = () => dayjs().format('YYYY-MM-DD');
export function validDay(value: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    dayjs(value).format('YYYY-MM-DD') === value
  );
}
export const prettyDate = (date: string) =>
  validDay(date) ? dayjs(date).format('D MMM YYYY') : date;

export function cycleError(
  c: Pick<ZakatCycle, 'startDateIso' | 'totalZakatPaise' | 'year'> &
    Partial<ZakatCycle>,
) {
  if (!validDay(c.startDateIso)) return 'Choose a valid start date.';
  if (
    c.endDateIso &&
    (!validDay(c.endDateIso) || c.endDateIso < c.startDateIso)
  )
    return 'The end date must be on or after the start date.';
  if (!Number.isInteger(c.year) || c.year < 1000 || c.year > 9999)
    return 'Enter a four-digit year.';
  if (
    c.zakatableWealthPaise != null &&
    validateCycleTotalPaise(c.zakatableWealthPaise)
  )
    return 'Enter a valid wealth amount.';
  if (c.nisabPaise != null && validatePaymentAmountPaise(c.nisabPaise))
    return 'Enter a positive nisab threshold.';
  return validateCycleTotalPaise(c.totalZakatPaise);
}
export function paymentError(
  c: ZakatCycle | undefined,
  p: Pick<ZakatPayment, 'amountPaise' | 'paidAtIso' | 'category'>,
) {
  if (!c) return 'This cycle is no longer available.';
  if (c.archived) return 'Restore this cycle before changing its payments.';
  if (!validDay(p.paidAtIso) || p.paidAtIso > localDate())
    return 'Choose a valid payment date up to today.';
  if (!PAYMENT_CATEGORIES.includes(p.category)) return 'Select a category.';
  return validatePaymentAmountPaise(p.amountPaise);
}

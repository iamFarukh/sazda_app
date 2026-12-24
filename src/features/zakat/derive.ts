import type { ZakatCycle, ZakatDerivedCycle, ZakatPayment } from './types';

export function hasZakatTarget(cycle: ZakatCycle) {
  return (
    cycle.totalZakatPaise > 0 ||
    (cycle.targetSet ?? cycle.zakatableWealthPaise != null)
  );
}

/**
 * Derived values only — never persist. Recomputed whenever cycle total or payment list changes.
 */
export function deriveCycle(
  cycle: ZakatCycle,
  payments: ZakatPayment[],
): ZakatDerivedCycle {
  const totalPaise = Math.max(0, Math.round(cycle.totalZakatPaise));
  const paidPaise = payments.reduce(
    (s, p) =>
      p.cycleId === cycle.id ? s + Math.max(0, Math.round(p.amountPaise)) : s,
    0,
  );
  const assessed = hasZakatTarget(cycle);
  const overpayPaise =
    assessed && paidPaise > totalPaise ? paidPaise - totalPaise : 0;
  const remainingPaise = Math.max(0, totalPaise - paidPaise);
  const progress01 = totalPaise <= 0 ? 0 : Math.min(1, paidPaise / totalPaise);

  return {
    cycleId: cycle.id,
    totalPaise,
    paidPaise,
    remainingPaise,
    overpayPaise,
    progress01,
  };
}

export function validatePaymentAmountPaise(paise: number): string | null {
  if (!Number.isSafeInteger(paise)) return 'Enter a valid amount';
  if (paise <= 0) return 'Amount must be greater than zero';
  return null;
}

export function validateCycleTotalPaise(paise: number): string | null {
  if (!Number.isSafeInteger(paise)) return 'Enter a valid amount';
  if (paise < 0) return 'Zakat total cannot be negative';
  return null;
}

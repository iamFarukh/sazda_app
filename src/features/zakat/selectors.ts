import { hasZakatTarget } from './derive';
import type {
  ZakatCycle,
  ZakatInsights,
  ZakatPayment,
  ZakatPaymentCategory,
} from './types';

export function paymentsForCycle(
  paymentsById: Record<string, ZakatPayment>,
  cycleId: string,
): ZakatPayment[] {
  return Object.values(paymentsById)
    .filter(p => p.cycleId === cycleId)
    .sort(
      (a, b) =>
        b.paidAtIso.localeCompare(a.paidAtIso) || b.createdAtMs - a.createdAtMs,
    );
}

export function computeInsights(payments: ZakatPayment[]): ZakatInsights {
  const byCategory = new Map<ZakatPaymentCategory, number>();
  const byMonth: Record<string, number> = {};
  let largest: ZakatPayment | null = null;
  const catCount = new Map<ZakatPaymentCategory, number>();

  for (const p of payments) {
    const amt = Math.max(0, p.amountPaise);
    byCategory.set(p.category, (byCategory.get(p.category) ?? 0) + amt);
    const month = p.paidAtIso.slice(0, 7);
    if (month.length === 7) {
      byMonth[month] = (byMonth[month] ?? 0) + amt;
    }
    catCount.set(p.category, (catCount.get(p.category) ?? 0) + 1);
    if (!largest || amt > largest.amountPaise) largest = p;
  }

  let mostFrequent: ZakatPaymentCategory | null = null;
  let maxC = 0;
  catCount.forEach((c, k) => {
    if (c > maxC) {
      maxC = c;
      mostFrequent = k;
    }
  });

  const byCategoryArr = Array.from(byCategory.entries())
    .map(([category, totalPaise]) => ({ category, totalPaise }))
    .sort((a, b) => b.totalPaise - a.totalPaise);

  return {
    byCategory: byCategoryArr,
    byMonth,
    largestPayment: largest,
    mostFrequentCategory: mostFrequent,
    paymentCount: payments.length,
  };
}

export function orderedCycles(
  cyclesById: Record<string, ZakatCycle>,
  cycleIds: string[],
): ZakatCycle[] {
  return cycleIds.map(id => cyclesById[id]).filter(Boolean) as ZakatCycle[];
}

export function pickActiveCycle(
  cyclesById: Record<string, ZakatCycle>,
  cycleIds: string[],
  activeCycleId: string | null,
): ZakatCycle | null {
  const active = activeCycleId ? cyclesById[activeCycleId] : null;
  if (active && !active.archived) return active;
  const id = cycleIds.find(key => cyclesById[key] && !cyclesById[key].archived);
  return id ? cyclesById[id] : null;
}

export function suggestCycleName(
  cycles: Record<string, ZakatCycle>,
  year = new Date().getFullYear(),
) {
  const base = 'Zakat ' + year;
  const names = new Set(
    Object.values(cycles).map(c => c.label.trim().toLowerCase()),
  );
  let candidate = base;
  for (let n = 2; names.has(candidate.toLowerCase()); n++)
    candidate = base + ' (' + n + ')';
  return candidate;
}

// Sum positive outstanding balances separately. A surplus in one year
// must not silently pay down an unrelated obligation in another year.
export function cycleOverview(
  cycles: ZakatCycle[],
  payments: Record<string, ZakatPayment>,
) {
  const totals = new Map<string, number>();
  for (const p of Object.values(payments)) {
    totals.set(p.cycleId, (totals.get(p.cycleId) ?? 0) + p.amountPaise);
  }
  let remaining = 0,
    unset = 0;
  for (const c of cycles) {
    if (c.archived) continue;
    if (!hasZakatTarget(c)) unset++;
    else remaining += Math.max(0, c.totalZakatPaise - (totals.get(c.id) ?? 0));
  }
  return { remaining, unset, totals };
}

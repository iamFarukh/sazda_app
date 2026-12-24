import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { newZakatId } from '../features/zakat/ids';
import type {
  ZakatCycle,
  ZakatPayment,
  ZakatPaymentCategory,
} from '../features/zakat/types';
import { cycleError, paymentError } from '../features/zakat/validation';
import { pickActiveCycle } from '../features/zakat/selectors';
import { zustandStorage } from '../services/storage';

import { scheduleZakatCloudSync } from '../services/firebase/zakatCloudSync';

type State = {
  /** ISO 4217 — future multi-currency; UI defaults to INR. */
  currency: 'INR';
  cyclesById: Record<string, ZakatCycle>;
  paymentsById: Record<string, ZakatPayment>;
  /** Newest-first order of cycle ids. */
  cycleIds: string[];
  activeCycleId: string | null;

  // Dirty record kinds and deletion markers are scoped to this account
  // and survive a restart while offline. IDs are unique across both kinds.
  dirty: Record<string, 'cycle' | 'payment'>;
  removed: Record<string, 'cycle' | 'payment'>;
  createCycle: (input: {
    label: string;
    year: number;
    startDateIso: string;
    endDateIso?: string | null;
    totalZakatPaise: number;
    zakatableWealthPaise?: number | null;
    nisabPaise?: number | null;
    targetSet?: boolean;
    notes?: string;
  }) => string;
  updateCycle: (
    cycleId: string,
    patch: Partial<
      Pick<
        ZakatCycle,
        | 'label'
        | 'year'
        | 'startDateIso'
        | 'endDateIso'
        | 'totalZakatPaise'
        | 'zakatableWealthPaise'
        | 'nisabPaise'
        | 'targetSet'
        | 'notes'
        | 'archived'
      >
    >,
  ) => void;
  setActiveCycle: (cycleId: string | null) => void;
  deleteCycle: (cycleId: string, uid: string | null) => Promise<void>;

  addPayment: (input: {
    cycleId: string;
    amountPaise: number;
    category: ZakatPaymentCategory;
    paidAtIso: string;
    note?: string;
  }) => { ok: true; id: string } | { ok: false; error: string };
  updatePayment: (
    paymentId: string,
    patch: Partial<
      Pick<ZakatPayment, 'amountPaise' | 'category' | 'paidAtIso' | 'note'>
    >,
  ) => { ok: true } | { ok: false; error: string };
  deletePayment: (paymentId: string, uid: string | null) => Promise<void>;

  mergeFromRemote: (
    cycles: ZakatCycle[],
    payments: ZakatPayment[],
    deletions?: Record<string, 'cycle' | 'payment'>,
  ) => void;
};

function safePaid(
  payments: Record<string, ZakatPayment>,
  cycleId: string,
  amount: number,
  exclude?: string,
) {
  let total = amount;
  for (const p of Object.values(payments)) {
    if (p.cycleId === cycleId && p.id !== exclude) total += p.amountPaise;
  }
  return Number.isSafeInteger(total);
}

const now = () => Date.now();

function sortCycleIds(
  cyclesById: Record<string, ZakatCycle>,
  ids: string[],
): string[] {
  return [...ids].sort(
    (a, b) =>
      (cyclesById[b]?.createdAtMs ?? 0) - (cyclesById[a]?.createdAtMs ?? 0),
  );
}

export const useZakatStore = create<State>()(
  persist(
    (set, get) => ({
      currency: 'INR',
      cyclesById: {},
      paymentsById: {},
      cycleIds: [],
      activeCycleId: null,

      dirty: {},
      removed: {},
      createCycle: input => {
        if (cycleError(input)) return '';
        const t = now();
        const id = newZakatId();
        const total = Math.max(0, Math.round(input.totalZakatPaise));
        const cycle: ZakatCycle = {
          id,
          label: input.label.trim() || `Zakat ${input.year}`,
          year: input.year,
          startDateIso: input.startDateIso,
          endDateIso: input.endDateIso ?? null,
          totalZakatPaise: total,
          zakatableWealthPaise: input.zakatableWealthPaise ?? null,
          nisabPaise: input.nisabPaise ?? null,
          targetSet:
            input.targetSet ??
            (total > 0 || input.zakatableWealthPaise != null),
          notes: input.notes?.trim() ?? '',
          archived: false,
          createdAtMs: t,
          updatedAtMs: t,
        };
        set(s => ({
          cyclesById: { ...s.cyclesById, [id]: cycle },
          cycleIds: sortCycleIds({ ...s.cyclesById, [id]: cycle }, [
            id,
            ...s.cycleIds.filter(x => x !== id),
          ]),
          activeCycleId: id,
          dirty: { ...s.dirty, [id]: 'cycle' },
        }));
        scheduleZakatCloudSync();
        return id;
      },

      updateCycle: (cycleId, patch) => {
        const c = get().cyclesById[cycleId];
        if (!c) return;
        if (c.archived && patch.archived !== false) return;
        const next = {
          ...c,
          ...patch,
          id: c.id,
          createdAtMs: c.createdAtMs,
          updatedAtMs: Math.max(now(), c.updatedAtMs + 1),
        };
        const archiveOnly =
          patch.archived !== undefined && Object.keys(patch).length === 1;
        if (!archiveOnly && cycleError(next)) return;
        set(s => {
          const cyclesById = { ...s.cyclesById, [cycleId]: next };
          return {
            cyclesById,
            dirty: { ...s.dirty, [cycleId]: 'cycle' },
            activeCycleId:
              pickActiveCycle(cyclesById, s.cycleIds, s.activeCycleId)?.id ??
              null,
          };
        });
        scheduleZakatCloudSync();
      },

      setActiveCycle: cycleId => {
        if (
          cycleId &&
          (!get().cyclesById[cycleId] || get().cyclesById[cycleId].archived)
        )
          return;
        set({ activeCycleId: cycleId });
      },

      deleteCycle: async cycleId => {
        if (!get().cyclesById[cycleId]) return;
        const payments = Object.values(get().paymentsById).filter(
          p => p.cycleId === cycleId,
        );
        set(s => {
          const restC = { ...s.cyclesById };
          delete restC[cycleId];
          const restP = { ...s.paymentsById };
          payments.forEach(p => {
            delete restP[p.id];
          });
          const cycleIds = s.cycleIds.filter(x => x !== cycleId);
          const dirty = { ...s.dirty, [cycleId]: 'cycle' as const };
          const removed = { ...s.removed, [cycleId]: 'cycle' as const };
          for (const payment of payments)
            dirty[payment.id] = removed[payment.id] = 'payment';
          return {
            cyclesById: restC,
            paymentsById: restP,
            cycleIds,
            dirty,
            removed,
            activeCycleId:
              pickActiveCycle(restC, cycleIds, s.activeCycleId)?.id ?? null,
          };
        });
        scheduleZakatCloudSync(500);
      },

      addPayment: input => {
        const err = paymentError(get().cyclesById[input.cycleId], input);
        if (err) return { ok: false, error: err };
        if (!safePaid(get().paymentsById, input.cycleId, input.amountPaise))
          return { ok: false, error: 'Payment total is too large.' };
        const t = now();
        const id = newZakatId();
        const p: ZakatPayment = {
          id,
          cycleId: input.cycleId,
          amountPaise: Math.round(input.amountPaise),
          category: input.category,
          paidAtIso: input.paidAtIso,
          note: input.note?.trim() ?? '',
          createdAtMs: t,
          updatedAtMs: t,
        };
        set(s => ({
          paymentsById: { ...s.paymentsById, [id]: p },
          dirty: { ...s.dirty, [id]: 'payment' },
        }));
        scheduleZakatCloudSync();
        return { ok: true, id };
      },

      updatePayment: (paymentId, patch) => {
        const p = get().paymentsById[paymentId];
        if (!p) return { ok: false, error: 'Payment not found' };
        const err = paymentError(get().cyclesById[p.cycleId], {
          ...p,
          ...patch,
        });
        if (err) return { ok: false, error: err };
        if (
          !safePaid(
            get().paymentsById,
            p.cycleId,
            patch.amountPaise ?? p.amountPaise,
            p.id,
          )
        )
          return { ok: false, error: 'Payment total is too large.' };
        const next: ZakatPayment = {
          ...p,
          ...patch,
          id: p.id,
          cycleId: p.cycleId,
          createdAtMs: p.createdAtMs,
          amountPaise:
            patch.amountPaise !== undefined
              ? Math.round(patch.amountPaise)
              : p.amountPaise,
          note: patch.note !== undefined ? patch.note.trim() : p.note,
          updatedAtMs: Math.max(now(), p.updatedAtMs + 1),
        };
        set(s => ({
          paymentsById: { ...s.paymentsById, [paymentId]: next },
          dirty: { ...s.dirty, [paymentId]: 'payment' },
        }));
        scheduleZakatCloudSync();
        return { ok: true };
      },

      deletePayment: async paymentId => {
        const old = get().paymentsById[paymentId];
        if (!old || get().cyclesById[old.cycleId]?.archived) return;
        set(s => {
          const paymentsById = { ...s.paymentsById };
          delete paymentsById[paymentId];
          return {
            paymentsById,
            dirty: { ...s.dirty, [paymentId]: 'payment' },
            removed: { ...s.removed, [paymentId]: 'payment' },
          };
        });
        scheduleZakatCloudSync(500);
      },

      mergeFromRemote: (remoteCycles, remotePayments, deletions = {}) =>
        set(s => {
          const cyclesById = { ...s.cyclesById };
          const paymentsById = { ...s.paymentsById };
          const removed = { ...s.removed, ...deletions };
          const dirty = { ...s.dirty };
          for (const [id, kind] of Object.entries(removed)) {
            if (kind === 'cycle') delete cyclesById[id];
            else delete paymentsById[id];
            if (deletions[id]) delete dirty[id];
          }
          for (const c of remoteCycles) {
            if (
              !c?.id ||
              removed[c.id] ||
              !Number.isSafeInteger(c.totalZakatPaise) ||
              c.totalZakatPaise < 0
            )
              continue;
            const local = cyclesById[c.id];
            if (!local || c.updatedAtMs > local.updatedAtMs) {
              cyclesById[c.id] = c;
              delete dirty[c.id];
            }
          }
          for (const p of remotePayments) {
            if (
              !p?.id ||
              removed[p.id] ||
              !cyclesById[p.cycleId] ||
              !Number.isSafeInteger(p.amountPaise) ||
              p.amountPaise <= 0
            )
              continue;
            const local = paymentsById[p.id];
            if (!local || p.updatedAtMs > local.updatedAtMs) {
              paymentsById[p.id] = p;
              delete dirty[p.id];
            }
          }
          for (const p of Object.values(paymentsById)) {
            if (removed[p.cycleId]) {
              delete paymentsById[p.id];
              delete dirty[p.id];
            }
          }
          const cycleIds = sortCycleIds(cyclesById, Object.keys(cyclesById));
          return {
            cyclesById,
            paymentsById,
            cycleIds,
            removed,
            dirty,
            activeCycleId:
              pickActiveCycle(cyclesById, cycleIds, s.activeCycleId)?.id ??
              null,
          };
        }),
    }),
    {
      name: 'sazda-zakat',
      storage: zustandStorage,
      version: 1,
      partialize: s => ({
        currency: s.currency,
        dirty: s.dirty,
        removed: s.removed,
        cyclesById: s.cyclesById,
        paymentsById: s.paymentsById,
        cycleIds: s.cycleIds,
        activeCycleId: s.activeCycleId,
      }),
    },
  ),
);

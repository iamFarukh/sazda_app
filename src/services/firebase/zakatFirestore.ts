import {
  collection,
  doc,
  getDocsFromServer,
  runTransaction,
  writeBatch,
} from 'firebase/firestore';
import type { ZakatCycle, ZakatPayment } from '../../features/zakat/types';
import { getFirebaseApp, getFirebaseDb } from './client';

type Kind = 'cycle' | 'payment';
const path = (kind: Kind) =>
  kind === 'cycle' ? 'zakatCycles' : 'zakatPayments';
function db() {
  if (!getFirebaseApp()) throw new Error('Zakat sync unavailable');
  return getFirebaseDb();
}

export async function readZakat(uid: string) {
  const user = doc(db(), 'users', uid);
  const [cycles, payments, deleted] = await Promise.all(
    ['zakatCycles', 'zakatPayments', 'zakatDeleted'].map(name =>
      getDocsFromServer(collection(user, name)),
    ),
  );
  const removed: Record<string, Kind> = {};
  for (const entry of deleted.docs) {
    const kind = entry.data().kind;
    if (kind === 'cycle' || kind === 'payment') removed[entry.id] = kind;
  }
  return {
    cycles: cycles.docs.map(d => ({ ...d.data(), id: d.id } as ZakatCycle)),
    payments: payments.docs.map(
      d => ({ ...d.data(), id: d.id } as ZakatPayment),
    ),
    removed,
  };
}

// Keep only an ID and record type after removal. A delayed offline edit on
// another device must never re-create the deleted financial record.
export async function removeZakatRecords(
  uid: string,
  entries: [string, Kind][],
) {
  for (let i = 0; i < entries.length; i += 200) {
    const user = doc(db(), 'users', uid);
    const batch = writeBatch(db());
    for (const [id, kind] of entries.slice(i, i + 200)) {
      batch.delete(doc(user, path(kind), id));
      batch.set(doc(user, 'zakatDeleted', id), { kind });
    }
    await batch.commit();
  }
}

// The caller supplies only changed records. Check versions inside the write
// transaction so a newer edit or a concurrent delete cannot be overwritten.
export async function pushAllZakatForUser(
  uid: string,
  cycles: ZakatCycle[],
  payments: ZakatPayment[],
) {
  const user = doc(db(), 'users', uid);
  const items = [...cycles, ...payments];
  for (let i = 0; i < items.length; i += 80) {
    const group = items.slice(i, i + 80);
    await runTransaction(db(), async tx => {
      const writes = await Promise.all(
        group.map(async item => {
          const parent = 'cycleId' in item ? item.cycleId : null;
          const ref = doc(user, path(parent ? 'payment' : 'cycle'), item.id);
          const [old, deleted, cycleDeleted] = await Promise.all([
            tx.get(ref),
            tx.get(doc(user, 'zakatDeleted', item.id)),
            parent ? tx.get(doc(user, 'zakatDeleted', parent)) : undefined,
          ]);
          if (
            deleted.exists() ||
            cycleDeleted?.exists() ||
            old.data()?.updatedAtMs > item.updatedAtMs
          )
            return null;
          return { ref, item };
        }),
      );
      for (const write of writes)
        if (write) tx.set(write.ref, write.item, { merge: true });
    });
  }
}

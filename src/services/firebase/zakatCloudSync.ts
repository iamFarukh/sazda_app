import { activeUserId, sessionGuard } from '../accountScope';
import {
  readZakat,
  removeZakatRecords,
  pushAllZakatForUser,
} from './zakatFirestore';
import { useZakatStore } from '../../store/zakatStore';

let pushTimer: ReturnType<typeof setTimeout> | undefined;
let lastPullMs = 0;
let currentSyncUid: string | null = null;
export function setZakatSyncUser(uid: string | null) {
  if (uid !== activeUserId() || uid === currentSyncUid) return;
  clearTimeout(pushTimer);
  currentSyncUid = uid;
  lastPullMs = 0;
  if (uid && Object.keys(useZakatStore.getState().dirty).length)
    scheduleZakatCloudSync();
}
export function scheduleZakatCloudSync(delayMs = 2000) {
  const uid = currentSyncUid;
  if (!uid || uid !== activeUserId()) return;
  clearTimeout(pushTimer);
  const current = sessionGuard(uid);
  pushTimer = setTimeout(() => {
    if (current()) flushZakatCloudSync();
  }, delayMs);
}
export async function pullAndMergeZakat(uid: string | null, force = false) {
  if (!uid || uid !== currentSyncUid || uid !== activeUserId()) return;
  const current = sessionGuard(uid);
  if (!force && Date.now() - lastPullMs < 60000) return;
  try {
    const { cycles, payments, removed } = await readZakat(uid);
    if (!current()) return;
    useZakatStore.getState().mergeFromRemote(cycles, payments, removed);
    lastPullMs = Date.now();
  } catch {
    // A failed read is not an empty account. Keep all local entries.
  }
  if (current() && Object.keys(useZakatStore.getState().dirty).length)
    scheduleZakatCloudSync();
}
export async function flushZakatCloudSync() {
  clearTimeout(pushTimer);
  const uid = currentSyncUid;
  if (!uid || uid !== activeUserId()) return;
  const current = sessionGuard(uid);
  const snapshot = useZakatStore.getState();
  const changes = Object.entries(snapshot.dirty);
  if (!changes.length) return;
  const deletions = changes.filter(([id]) => snapshot.removed[id]);
  const cycles = changes.map(([id]) => snapshot.cyclesById[id]).filter(Boolean);
  const payments = changes
    .map(([id]) => snapshot.paymentsById[id])
    .filter(Boolean);
  try {
    if (deletions.length) await removeZakatRecords(uid, deletions);
    if (!current()) return;
    if (cycles.length || payments.length)
      await pushAllZakatForUser(uid, cycles, payments);
    if (!current()) return;
    useZakatStore.setState(state => {
      const dirty = { ...state.dirty };
      for (const [id] of changes) {
        if (
          state.cyclesById[id] === snapshot.cyclesById[id] &&
          state.paymentsById[id] === snapshot.paymentsById[id] &&
          state.removed[id] === snapshot.removed[id]
        )
          delete dirty[id];
      }
      return { dirty };
    });
  } catch {
    // Pending changes remain in account-scoped storage for the next retry.
    if (current()) lastPullMs = 0;
  }
}

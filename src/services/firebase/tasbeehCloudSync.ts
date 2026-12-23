import { activeUserId, sessionGuard } from '../accountScope';
import { pullTasbeehLogs, pushTasbeehLog } from './tasbeehFirestore';
import { useTasbeehStore } from '../../store/tasbeehStore';

let pushTimer: ReturnType<typeof setTimeout> | null = null;
let lastPullMs = 0;
const MIN_PULL_INTERVAL_MS = 60_000;

let currentSyncUid: string | null = null;

export function setTasbeehSyncUser(uid: string | null): void {
  if (uid !== activeUserId() || uid === currentSyncUid) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = null;
  lastPullMs = 0;
  currentSyncUid = uid;
}

export function scheduleTasbeehCloudSync(delayMs = 2000): void {
  const uid = currentSyncUid;
  if (!uid || uid !== activeUserId()) return;
  if (pushTimer) clearTimeout(pushTimer);
  const current = sessionGuard(uid);
  pushTimer = setTimeout(() => {
    if (!current()) return;
    pushTimer = null;
    const s = useTasbeehStore.getState();
    const log = {
      cycles: s.cycles,
      updatedAt: s.lastUpdatedAt || Date.now()
    };
    void pushTasbeehLog(uid, log).catch(() => {});
  }, delayMs);
}

export async function pullAndMergeTasbeeh(uid: string | null, force = false): Promise<void> {
  if (!uid || uid !== activeUserId()) return;
  const current = sessionGuard(uid);
  const now = Date.now();
  if (!force && now - lastPullMs < MIN_PULL_INTERVAL_MS) return;
  lastPullMs = now;
  try {
    const remoteLog = await pullTasbeehLogs(uid);
    if (remoteLog && current()) {
      useTasbeehStore.getState().mergeFromRemote(remoteLog);
    }
  } catch {
    /* errors logged inside firestore service */
  }
}

export function flushTasbeehCloudSync(): void {
  if (pushTimer) {
    clearTimeout(pushTimer);
    pushTimer = null;
  }
  const uid = currentSyncUid;
  if (!uid || uid !== activeUserId()) return;
  const s = useTasbeehStore.getState();
  const log = {
    cycles: s.cycles,
    updatedAt: s.lastUpdatedAt || Date.now()
  };
  void pushTasbeehLog(uid, log).catch(() => {});
}

import { activeUserId, sessionGuard } from '../accountScope';
import {
  pullPrayerLogs,
  pushPrayerEdit,
} from './prayerTrackerFirestore';
import { usePrayerTrackerStore } from '../../store/prayerTrackerStore';

let pushTimer: ReturnType<typeof setTimeout> | null = null;
let lastPullMs = 0;
let currentSyncUid: string | null = null;

export function setPrayerSyncUser(uid: string | null): void {
  if (uid !== activeUserId() || uid === currentSyncUid) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = null;
  currentSyncUid = uid;
  lastPullMs = 0;
  if (uid && Object.keys(usePrayerTrackerStore.getState().pending).length) {
    schedulePrayerCloudSync();
  }
}

export function schedulePrayerCloudSync(delayMs = 2000): void {
  if (!currentSyncUid || currentSyncUid !== activeUserId()) return;
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    void flushPrayerCloudSync();
  }, delayMs);
}

export async function flushPrayerCloudSync(): Promise<void> {
  if (pushTimer) clearTimeout(pushTimer);
  pushTimer = null;
  const uid = currentSyncUid;
  if (!uid || uid !== activeUserId()) return;
  const current = sessionGuard(uid);
  const { pending, acknowledge } = usePrayerTrackerStore.getState();
  await Promise.all(
    Object.entries(pending).map(async ([day, edit]) => {
      try {
        await pushPrayerEdit(uid, day, edit);
        if (current()) acknowledge(day, edit);
      } catch {
        // Pending edits are persisted until acknowledged, including offline resets.
      }
    }),
  );
}

export async function pullAndMergePrayer(
  uid: string | null,
  force = false,
): Promise<void> {
  if (!uid || uid !== currentSyncUid || uid !== activeUserId()) return;
  if (!force && Date.now() - lastPullMs < 60_000) return;
  const current = sessionGuard(uid);
  const before = usePrayerTrackerStore.getState();
  if (Object.keys(before.pending).length) schedulePrayerCloudSync();
  try {
    const remote = await pullPrayerLogs(uid);
    // A write or acknowledgement during a fetch can make the response obsolete.
    if (!current() || before !== usePrayerTrackerStore.getState()) return;
    before.mergeFromRemote(remote);
    lastPullMs = Date.now();
  } catch {
    // No reliable snapshot. Keep the local copy.
  }
}

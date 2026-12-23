import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDocsFromServer,
  setDoc,
} from 'firebase/firestore';
import type { DayPrayerLog, PrayerEdit } from '../../store/prayerTrackerStore';
import { getFirebaseDb } from './client';

/** Only a complete server snapshot can tell us a previously synced date was deleted. */
export async function pullPrayerLogs(
  uid: string,
): Promise<Record<string, DayPrayerLog>> {
  const snapshot = await getDocsFromServer(
    collection(getFirebaseDb(), 'users', uid, 'prayerTracker'),
  );
  const days: Record<string, DayPrayerLog> = {};
  for (const row of snapshot.docs) {
    const day = row.data() as DayPrayerLog;
    if (Object.keys(day).length) days[row.id] = day;
  }
  return days;
}

export async function pushPrayerEdit(
  uid: string,
  dateKey: string,
  edit: PrayerEdit,
): Promise<void> {
  const ref = doc(getFirebaseDb(), 'users', uid, 'prayerTracker', dateKey);
  if (edit.reset) {
    // A new mark made immediately after a reset must replace the entire old day.
    const entries = Object.entries(edit.marks).filter(
      ([, mark]) => mark !== 'clear',
    );
    if (entries.length) await setDoc(ref, Object.fromEntries(entries));
    else await deleteDoc(ref);
    return;
  }
  // Leave unrelated prayers edited on other devices alone.
  const fields = Object.entries(edit.marks).map(([key, mark]) => [
    key,
    mark === 'clear' ? deleteField() : mark,
  ]);
  await setDoc(ref, Object.fromEntries(fields), { merge: true });
}

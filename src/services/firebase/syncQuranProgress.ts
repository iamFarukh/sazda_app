import { activeUserId, sessionGuard } from '../accountScope';
import type { FirebaseUserSnapshot } from '../../store/authStore';
import { useProfileStore } from '../../store/profileStore';
import { useQuranProgressStore } from '../../store/quranProgressStore';
import {
  readUserDocument,
  readUserBookmarks,
  writeUserProfileBasics,
  writeUserProfileExtras,
  writeUserQuranProgress,
  type FirestoreUserDoc,
} from './userDocument';

export async function pushLocalQuranToCloud(uid: string): Promise<void> {
  const current = sessionGuard(uid);
  if (!current()) return;
  const s = useQuranProgressStore.getState();
  const at = Date.now();
  await writeUserQuranProgress(uid, {
    lastRead: s.lastRead,
    recentSurahs: s.recentSurahs,
    showTranslation: s.showTranslation,
    ayahsEngagedTotal: s.ayahsEngagedTotal,
    updatedAtMs: at,
  });
  if (current()) s.markCloudPushed(at);
}

export async function pushLocalProfileExtrasToCloud(
  uid: string,
): Promise<void> {
  if (uid !== activeUserId()) return;
  const p = useProfileStore.getState();
  await writeUserProfileExtras(uid, {
    tagline: p.tagline,
    featuredDua: p.featuredDua,
  });
}

async function mergeQuran(
  uid: string,
  remote: FirestoreUserDoc | null,
): Promise<void> {
  const current = sessionGuard(uid);
  const rq = remote?.quran;
  const local = useQuranProgressStore.getState();

  // Merge Quran Progress Doc
  if (
    rq &&
    typeof rq.updatedAtMs === 'number' &&
    rq.updatedAtMs > local.lastFirestoreWriteMs
  ) {
    useQuranProgressStore.getState().applyRemoteQuran(rq);
  } else if (
    local.lastRead ||
    local.recentSurahs.length ||
    local.ayahsEngagedTotal ||
    !local.showTranslation
  ) {
    await pushLocalQuranToCloud(uid);
  }

  if (!current()) return;
  try {
    const remoteBookmarks = await readUserBookmarks(uid);
    if (
      current() &&
      remoteBookmarks.length &&
      local.bookmarks === useQuranProgressStore.getState().bookmarks
    ) {
      useQuranProgressStore
        .getState()
        .setHydratedBookmarks(
          remoteBookmarks.sort((a, b) => b.createdAt - a.createdAt),
        );
    }
  } catch {
    // offline or failed - do nothing, let local persist
  }
}

function applyProfileFromAuthAndRemote(
  authProfile: FirebaseUserSnapshot,
  remote: FirestoreUserDoc | null,
): void {
  const authName = authProfile.displayName?.trim();
  const firstFromAuth = authName?.split(/\s+/)[0];
  const remoteName = remote?.displayName?.trim();
  const firstFromRemote = remoteName?.split(/\s+/)[0];
  const displayName = firstFromAuth || firstFromRemote || remoteName || 'Guest';

  const photoURL = authProfile.photoURL ?? remote?.photoURL ?? null;

  const p = useProfileStore.getState();
  const tagline =
    remote?.tagline != null && String(remote.tagline).trim() !== ''
      ? String(remote.tagline).trim()
      : p.tagline;
  const featuredDua =
    remote?.featuredDua != null && String(remote.featuredDua).trim() !== ''
      ? String(remote.featuredDua).trim()
      : p.featuredDua;
  p.applyRemoteSync({
    displayName,
    photoURL,
    tagline,
    featuredDua,
  });
}

/**
 * Pull Firestore user doc + auth profile into local stores; push Quran if cloud is not newer.
 */
export async function hydrateSignedInUserFromCloud(
  uid: string,
  authProfile: FirebaseUserSnapshot,
): Promise<void> {
  const current = sessionGuard(uid);
  if (!current() || uid !== authProfile.uid) return;
  await writeUserProfileBasics(uid, {
    displayName: authProfile.displayName,
    email: authProfile.email,
    photoURL: authProfile.photoURL,
  });
  if (!current()) return;
  const remote = await readUserDocument(uid);
  if (!current()) return;
  await mergeQuran(uid, remote);
  if (current()) applyProfileFromAuthAndRemote(authProfile, remote);
}

/** Used after Google sign-in success screen (same as full hydrate). */
export async function syncAfterGoogleLogin(
  uid: string,
  profile: FirebaseUserSnapshot,
): Promise<void> {
  if (uid !== activeUserId() || uid !== profile.uid) return;
  // Update local UI immediately to prevent "Guest" fallback if network hangs
  const first = profile.displayName?.trim().split(/\s+/)[0];
  if (first) {
    useProfileStore.getState().setDisplayName(first);
  }

  await hydrateSignedInUserFromCloud(uid, profile);
}

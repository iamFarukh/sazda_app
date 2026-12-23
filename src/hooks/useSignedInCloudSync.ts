import { useEffect, useRef, useState } from 'react';
import { sessionGuard } from '../services/accountScope';
import { useAuthStore } from '../store/authStore';
import { useProfileStore } from '../store/profileStore';
import { useQuranProgressStore } from '../store/quranProgressStore';
import {
  hydrateSignedInUserFromCloud,
  pushLocalProfileExtrasToCloud,
  pushLocalQuranToCloud,
} from '../services/firebase/syncQuranProgress';

const PROFILE_DEBOUNCE_MS = 3500;
const QURAN_DEBOUNCE_MS = 4500;

/**
 * After Google sign-in (or cold start with a session): hydrate profile + Quran from Firestore,
 * then debounce-push local edits to the cloud.
 */
export function useSignedInCloudSync() {
  const uid = useAuthStore(s => s.firebaseUser?.uid);
  const needsCelebration = useAuthStore(s => s.needsCelebration);
  const guestSession = useAuthStore(s => s.guestSession);
  const authFingerprint = useAuthStore(s =>
    s.firebaseUser
      ? `${s.firebaseUser.uid}|${s.firebaseUser.displayName ?? ''}|${
          s.firebaseUser.photoURL ?? ''
        }`
      : '',
  );

  const [hydratedUid, setHydratedUid] = useState<string | null>(null);
  const qTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const pTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  useEffect(() => {
    if (guestSession || needsCelebration || !uid) {
      setHydratedUid(null);
      return;
    }

    const user = useAuthStore.getState().firebaseUser;
    if (!user) {
      setHydratedUid(null);
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setHydratedUid(null);

    (async () => {
      try {
        await Promise.race([
          hydrateSignedInUserFromCloud(uid, user),
          new Promise<void>(resolve => {
            timer = setTimeout(resolve, 5000);
          }),
        ]);
      } catch {
        /* offline / rules — still allow app use */
      } finally {
        if (timer) clearTimeout(timer);
      }
      if (!cancelled) {
        setHydratedUid(uid);
      }
    })();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [uid, guestSession, needsCelebration, authFingerprint]);

  useEffect(() => {
    if (!uid || hydratedUid !== uid || guestSession || needsCelebration) return;
    const current = sessionGuard(uid);

    const scheduleQuran = () => {
      if (qTimerRef.current) clearTimeout(qTimerRef.current);
      qTimerRef.current = setTimeout(() => {
        if (current()) pushLocalQuranToCloud(uid).catch(() => {});
      }, QURAN_DEBOUNCE_MS);
    };

    const scheduleProfile = () => {
      if (pTimerRef.current) clearTimeout(pTimerRef.current);
      pTimerRef.current = setTimeout(() => {
        if (current()) pushLocalProfileExtrasToCloud(uid).catch(() => {});
      }, PROFILE_DEBOUNCE_MS);
    };

    const unQ = useQuranProgressStore.subscribe((next, prev) => {
      // Acknowledging a cloud write or changing local UI preferences is not a reading edit.
      if (!current() || next.lastFirestoreWriteMs !== prev.lastFirestoreWriteMs)
        return;
      if (
        next.lastRead !== prev.lastRead ||
        next.recentSurahs !== prev.recentSurahs ||
        next.showTranslation !== prev.showTranslation ||
        next.ayahsEngagedTotal !== prev.ayahsEngagedTotal
      )
        scheduleQuran();
    });
    // Loading a session (especially after a timeout) must not replace a remote
    // profile with the new cache's defaults.
    const unP = useProfileStore.subscribe((next, prev) => {
      if (
        current() &&
        (next.tagline !== prev.tagline || next.featuredDua !== prev.featuredDua)
      ) {
        scheduleProfile();
      }
    });

    return () => {
      unQ();
      unP();
      if (qTimerRef.current) clearTimeout(qTimerRef.current);
      if (pTimerRef.current) clearTimeout(pTimerRef.current);
    };
  }, [hydratedUid, uid, guestSession, needsCelebration]);
}

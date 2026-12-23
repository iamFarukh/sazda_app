/** A new session invalidates callbacks even when the same UID signs in again. */
let session: { uid: string | null } = { uid: null };

export function activeUserId() {
  return session.uid;
}

export function beginAccountSession(uid: string | null) {
  session = { uid };
}

export function sessionGuard(uid: string) {
  const owner = session;
  return () => owner === session && owner.uid === uid;
}

export function accountStorageKey(name: string) {
  return session.uid ? `${name}:user:${session.uid}` : `${name}:guest`;
}

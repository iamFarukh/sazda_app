import { PermissionsAndroid, Platform } from 'react-native';

const FINE = PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION;
const COARSE = PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION;

type Access = 'fine' | 'coarse' | 'denied' | 'blocked' | 'unknown';

/** Only an explicit action may invoke the Android permission dialog. */
export async function locationAccess(interactive: boolean): Promise<Access> {
  // iOS reports access through the position callback.
  if (Platform.OS !== 'android') return 'unknown';
  if (await PermissionsAndroid.check(FINE)) return 'fine';
  if (await PermissionsAndroid.check(COARSE)) return 'coarse';
  if (!interactive) return 'denied';

  const result = await PermissionsAndroid.requestMultiple([FINE, COARSE]);
  if (result[FINE] === PermissionsAndroid.RESULTS.GRANTED) return 'fine';
  if (result[COARSE] === PermissionsAndroid.RESULTS.GRANTED) return 'coarse';
  return result[COARSE] === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN
    ? 'blocked'
    : 'denied';
}

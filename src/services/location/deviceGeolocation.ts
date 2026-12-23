import { Platform } from 'react-native';
import Geolocation from '@react-native-community/geolocation';

/**
 * We request runtime permission with PermissionsAndroid first.
 * Letting the native geolocation module also prompt can race or confuse Android.
 */
Geolocation.setRNConfiguration({
  skipPermissionRequests: true,
  authorizationLevel: 'whenInUse',
  locationProvider: 'auto',
});

type GeoErr = { code?: number; message?: string };

function formatGeolocationError(err: GeoErr): string {
  const code = typeof err.code === 'number' ? err.code : undefined;
  const msg = err.message?.trim();
  if (code === 1) return 'Location permission denied.';
  if (code === 2)
    return 'Location is off or unavailable. Turn on Location in device settings and try again.';
  if (code === 3)
    return 'Location timed out. Turn on Location, try Wi‑Fi or move outdoors, then try again.';
  return msg || 'Could not get location';
}

export function requestDevicePosition(
  onSuccess: (lat: number, lon: number, accuracy: number) => void,
  onError: (message: string, denied: boolean) => void,
  interactive: boolean,
  fineAccess: boolean,
  fresh = interactive,
): void {
  const locate = (highAccuracy: boolean, fallback = false) => {
    Geolocation.getCurrentPosition(
      ({ coords }) =>
        onSuccess(coords.latitude, coords.longitude, coords.accuracy),
      err => {
        if (err.code !== 1 && fallback) {
          locate(!highAccuracy);
          return;
        }
        onError(formatGeolocationError(err), err.code === 1);
      },
      {
        enableHighAccuracy: highAccuracy,
        timeout: highAccuracy ? 22_000 : 12_000,
        maximumAge: fresh ? 0 : 60_000,
      },
    );
  };
  if (interactive && Platform.OS === 'ios') Geolocation.requestAuthorization();
  const android = Platform.OS === 'android';
  locate(!android || (fineAccess && fresh), android && fineAccess);
}

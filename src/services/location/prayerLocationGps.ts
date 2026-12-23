import { Linking, Platform } from 'react-native';
import { usePrayerLocationStore as store } from '../../store/prayerLocationStore';
import { requestDevicePosition } from './deviceGeolocation';
import { locationAccess } from './locationPermission';
import { reverseGeocodeCity } from './reverseGeocode';

const MAX_AGE = 15 * 60_000;
let inFlight: Promise<void> | undefined;

async function locate(interactive: boolean) {
  const { saved, status } = store.getState();
  if (interactive && status === 'blocked') {
    await Linking.openSettings();
    return;
  }
  // iOS has no permission check API here. Wait for a user action before the first fix.
  if (Platform.OS === 'ios' && !interactive && !saved && status !== 'blocked') {
    return;
  }
  const access = await locationAccess(interactive);
  if (access === 'denied' || access === 'blocked') {
    store.setState({
      status: status === 'blocked' ? 'blocked' : access,
      locationError: null,
    });
    return;
  }
  const timezoneId = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const zoneChanged = !!saved && saved.timezoneId !== timezoneId;
  const age = saved ? Date.now() - saved.updatedAt : Infinity;
  if (
    !interactive &&
    saved &&
    status === 'ready' &&
    age >= 0 &&
    age < MAX_AGE &&
    !zoneChanged &&
    (access !== 'coarse' || saved.approximate)
  ) {
    return;
  }

  store.setState({ status: 'requesting', locationError: null });
  // Some providers can fail to invoke either callback. Bound the whole fix
  // (12 s network + 22 s GPS) and ignore any late result after retry.
  let finished = false;
  let timeout: ReturnType<typeof setTimeout>;
  await new Promise<void>(resolve => {
    timeout = setTimeout(() => {
      store.setState({
        status: 'error',
        locationError:
          'Location timed out. Check device settings and try again.',
      });
      resolve();
    }, 35_000);
    requestDevicePosition(
      (latitude, longitude, accuracy) => {
        if (finished) return;
        // Keep a known name during a refresh, never carry it to another place.
        const samePlace =
          saved &&
          saved.latitude.toFixed(3) === latitude.toFixed(3) &&
          saved.longitude.toFixed(3) === longitude.toFixed(3);
        const fix = {
          latitude,
          longitude,
          updatedAt: Date.now(),
          timezoneId,
          countryCode: samePlace ? saved.countryCode : undefined,
          approximate:
            access === 'coarse' || !(accuracy >= 0 && accuracy <= 100),
          city:
            samePlace && saved.city
              ? saved.city
              : `${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`,
        };
        store.setState({ saved: fix, status: 'ready' });
        resolve();
        // A slow or failed name lookup must never hold up times or overwrite a later fix.
        reverseGeocodeCity(latitude, longitude)
          .then(({ city, countryCode }) => {
            if (store.getState().saved === fix) {
              store
                .getState()
                .setSaved({
                  ...fix,
                  city,
                  countryCode: countryCode ?? fix.countryCode,
                });
            }
          })
          .catch(() => {
            // Keep the coordinates as a usable offline label.
          });
      },
      (message, denied) => {
        if (finished) return;
        if (denied) {
          store.setState({
            status: Platform.OS === 'ios' ? 'blocked' : 'denied',
          });
        } else {
          store.setState({ status: 'error', locationError: message });
        }
        resolve();
      },
      interactive,
      access === 'fine',
      interactive || zoneChanged,
    );
  }).finally(() => {
    finished = true;
    clearTimeout(timeout);
  });
}

/** Share work across tabs and any foreground events caused by the system dialog. */
export function fetchAndPersistPrayerLocation(
  interactive = false,
): Promise<void> {
  if (!inFlight) {
    inFlight = locate(interactive)
      .catch(() => {
        store.setState({
          status: 'error',
          locationError:
            'Unable to get location. Check device settings and try again.',
        });
      })
      .finally(() => {
        inFlight = undefined;
      });
  }
  return inFlight;
}

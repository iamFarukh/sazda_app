import { formatIsoDayKey } from '../../features/prayerCalc';
import notifee, {
  AndroidImportance,
  AuthorizationStatus,
  type Notification,
  TriggerType,
  AndroidVisibility,
  AndroidCategory,
  AndroidStyle,
} from '@notifee/react-native';
import { PermissionsAndroid, Platform } from 'react-native';
import type { FiveDailyPrayer } from '../../store/prayerTrackerStore';
import { formatHhmmTo12h } from '../../utils/prayerTimesDisplay';
import { prayerDisplayLabel } from '../../utils/prayerDisplayLabel';
import { useAdhanSettingsStore } from '../../store/adhanSettingsStore';
import { usePrayerReminderStore } from '../../store/prayerReminderStore';
import { usePrayerTrackerStore } from '../../store/prayerTrackerStore';
import { prayerPlan, type PrayerDay } from './prayerPlan';
import {
  showAndroidCustomPrayerNotification,
  type SazdaNotificationVariant,
} from './sazdaCustomNotificationAndroid';
import { getIOSNotificationSoundFilename } from '../../constants/adhanBuiltInSounds';
import type { CustomSound } from '../../store/adhanSettingsStore';
import { ensureGeneralNotificationChannel } from './channels';

function buildIosSoundForAdhan(
  volumeMode: 'LOUD' | 'SOFT' | 'SILENT',
  soundId: string,
  customSounds: CustomSound[],
): string | undefined {
  if (volumeMode === 'SILENT') return undefined;
  if (soundId === 'default') return 'default';
  const customSound = customSounds.find(c => c.id === soundId);
  if (customSound?.uri) {
    return customSound.uri.split('/').pop() || 'default';
  }
  return getIOSNotificationSoundFilename(soundId) ?? 'default';
}

/** Adhan notification copy (custom Adhan sound only). */
export function buildAdhanNotificationCopy(
  prayer: FiveDailyPrayer,
  timingsHhmm: string,
  adhanDelayMinutes: number,
): { meta: string; headline: string; detail: string } {
  const atLabel = formatHhmmTo12h(timingsHhmm);
  const meta = 'SAZDA • ADHAN';
  const headline = `${prayerDisplayLabel(prayer)}`;
  const detail =
    adhanDelayMinutes === 0
      ? `Prayer time begins at ${atLabel}.`
      : `${adhanDelayMinutes} min after prayer began (${atLabel}).`;
  return { meta, headline, detail };
}

/** Follow-up reminder — system default sound only. */
export function buildFollowUpNotificationCopy(prayer: FiveDailyPrayer): {
  meta: string;
  headline: string;
  detail: string;
} {
  return {
    meta: 'SAZDA • REMINDER',
    headline: `Still time for ${prayerDisplayLabel(prayer)}`,
    detail: 'If you have not prayed yet, this is a gentle reminder.',
  };
}

function adhanAndroidStyle(meta: string, headline: string, detail: string) {
  return {
    type: AndroidStyle.INBOX as const,
    lines: [meta, headline, detail],
    title: headline,
    summary: meta,
  };
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'android' && Platform.Version >= 33) {
    const result = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    );
    if (result !== PermissionsAndroid.RESULTS.GRANTED) {
      return false;
    }
  }
  const settings = await notifee.requestPermission();
  return (
    settings.authorizationStatus === AuthorizationStatus.AUTHORIZED ||
    settings.authorizationStatus === AuthorizationStatus.PROVISIONAL
  );
}

/**
 * Adhan / prayer-time notifications ONLY. Custom sound + high importance.
 * Do not use for follow-up reminders.
 */
export async function getOrCreateAdhanChannel(
  soundId: string,
  volumeMode: 'LOUD' | 'SOFT' | 'SILENT',
  vibrationEnabled: boolean,
): Promise<string> {
  if (Platform.OS !== 'android') return 'default';

  if (volumeMode === 'SILENT') {
    const id = `sazda3-adhan-silent-${vibrationEnabled}`;
    try {
      await notifee.deleteChannel('sazda-adhan-silent');
    } catch {
      /* no-op */
    }
    await notifee.createChannel({
      id,
      name: 'Silent Adhan Alerts',
      importance: AndroidImportance.LOW,
      sound: undefined,
      vibration: vibrationEnabled,
      visibility: AndroidVisibility.PUBLIC,
    });
    return id;
  }

  const id = `sazda3-adhan-${soundId}-${volumeMode.toLowerCase()}-${vibrationEnabled}`;
  const legacyId = `sazda-adhan-${soundId}-${volumeMode.toLowerCase()}`;
  let soundPath = 'default';

  if (soundId !== 'default') {
    const customSound = useAdhanSettingsStore
      .getState()
      .customSounds.find(c => c.id === soundId);
    if (customSound && customSound.uri) {
      soundPath = customSound.uri;
    } else {
      soundPath = soundId;
    }
  }

  try {
    await notifee.deleteChannel(legacyId);
  } catch {
    /* no-op */
  }

  await notifee.createChannel({
    id,
    name: `Adhan Alerts (${soundId})`,
    importance: AndroidImportance.HIGH,
    sound: soundPath,
    vibration: vibrationEnabled,
    visibility: AndroidVisibility.PUBLIC,
    bypassDnd: volumeMode === 'LOUD',
  });

  return id;
}

function isPrayerAlarm(id: string) {
  return id.startsWith('sazda-adhan-') || id.startsWith('sazda-salah-');
}

export async function cancelAllAdhanReminders(): Promise<void> {
  const ids = (await notifee.getTriggerNotificationIds()).filter(isPrayerAlarm);
  if (ids.length) await notifee.cancelTriggerNotifications(ids);
}

/** One-time welcome after enabling notifications — uses default channel, not alarm category. */
export async function displayWelcomeContextNotification(payload: {
  meta: string;
  headline: string;
  detail: string;
  variant: SazdaNotificationVariant;
}): Promise<void> {
  const state = useAdhanSettingsStore.getState();
  const nid = `sazda-welcome-context-${Date.now()}`;
  const channelId = await ensureGeneralNotificationChannel(
    state.vibrationEnabled,
  );

  const usedNative = await showAndroidCustomPrayerNotification({
    id: nid,
    channelId,
    meta: payload.meta,
    headline: payload.headline,
    body: payload.detail,
    variant: payload.variant,
  });
  if (usedNative) {
    return;
  }

  await notifee.displayNotification({
    id: nid,
    title: payload.headline,
    subtitle: payload.meta,
    body: payload.detail,
    android: {
      channelId,
      category: AndroidCategory.REMINDER,
      pressAction: { id: 'default' },
      style: adhanAndroidStyle(payload.meta, payload.headline, payload.detail),
    },
    ios: {
      sound: 'default',
      interruptionLevel: 'active',
    },
  });
}

/** Replace by stable ID. Never tear down the whole schedule during an API refresh. */
export async function rescheduleAdhanReminders(
  days: PrayerDay[],
  extendOnly = false,
): Promise<void> {
  const state = useAdhanSettingsStore.getState();
  if (!state.masterEnabled) return cancelAllAdhanReminders();
  if (!days.length) return;

  const prefs = usePrayerReminderStore.getState();
  const plan = prayerPlan(
    days,
    prefs.byPrayer,
    prefs.followUpByPrayer,
    state.adhanDelayMinutes,
    prefs.reminderDelayMinutes,
    usePrayerTrackerStore.getState().byDay,
  );
  const pending = await notifee.getTriggerNotifications();
  const existing = new Map(pending.map(item => [item.notification.id, item]));
  const keep = new Set(plan.map(item => item.id));
  const stale = Array.from(existing.keys()).filter(
    (id): id is string => !!id && isPrayerAlarm(id) && !keep.has(id),
  );
  // Remove obsolete dates and disabled prayers before consuming new trigger slots.
  if (!extendOnly && stale.length)
    await notifee.cancelTriggerNotifications(stale);
  const channels = new Map<string, string>();
  for (const { id, prayer, timestamp, followUp, time } of plan) {
    // A background task must not restore a follow-up that was explicitly cleared.
    if (
      extendOnly &&
      (existing.has(id) || id.slice(-10) <= formatIsoDayKey(new Date()))
    )
      continue;
    const { soundId, volumeMode } = state.byPrayer[prayer];
    const channelKey = followUp ? 'general' : soundId + '-' + volumeMode;
    let channelId = channels.get(channelKey);
    if (!channelId) {
      channelId = followUp
        ? await ensureGeneralNotificationChannel(state.vibrationEnabled)
        : await getOrCreateAdhanChannel(
            soundId,
            volumeMode,
            state.vibrationEnabled,
          );
      channels.set(channelKey, channelId);
    }
    const { meta, headline, detail } = followUp
      ? buildFollowUpNotificationCopy(prayer)
      : buildAdhanNotificationCopy(prayer, time, state.adhanDelayMinutes);
    const sound = followUp
      ? 'default'
      : buildIosSoundForAdhan(volumeMode, soundId, state.customSounds);
    const signature = JSON.stringify([
      timestamp,
      channelId,
      sound,
      detail,
      followUp ? null : volumeMode,
    ]);
    if (
      existing.get(id)?.notification.data?.signature === signature ||
      timestamp <= Date.now()
    )
      continue;

    const notification: Notification = {
      id,
      title: headline,
      subtitle: meta,
      body: detail,
      data: { signature },
      android: {
        channelId,
        category: followUp ? AndroidCategory.REMINDER : AndroidCategory.ALARM,
        pressAction: { id: 'default' },
        style: adhanAndroidStyle(meta, headline, detail),
      },
      ios: {
        ...(sound ? { sound } : {}),
        interruptionLevel:
          !followUp && volumeMode === 'LOUD' ? 'timeSensitive' : 'active',
      },
    };
    await notifee.createTriggerNotification(notification, {
      type: TriggerType.TIMESTAMP,
      timestamp,
    });
  }
}

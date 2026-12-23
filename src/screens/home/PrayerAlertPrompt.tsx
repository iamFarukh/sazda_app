import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BellRing, X } from 'lucide-react-native';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { MotionPressable } from '../../components/atoms/MotionPressable';
import { useNotificationOnboardingStore } from '../../store/notificationOnboardingStore';
import { useAdhanSettingsStore } from '../../store/adhanSettingsStore';
import { usePrayerReminderStore } from '../../store/prayerReminderStore';
import { requestNotificationPermission } from '../../services/notifications/prayerReminders';
import type { MainTabParamList } from '../../navigation/types';
import { hapticLight } from '../../utils/appHaptics';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import { useHomeTheme } from './homeTheme';

export function PrayerAlertPrompt() {
  const c = useHomeTheme();
  const tabs = useNavigation().getParent<NavigationProp<MainTabParamList>>();
  const hasSeen = useNotificationOnboardingStore(
    s => s.hasSeenNotificationPrompt,
  );
  const dismiss = useNotificationOnboardingStore(
    s => s.completeNotificationPrompt,
  );
  const [busy, setBusy] = useState(false);
  if (hasSeen) return null;
  const enable = async () => {
    if (busy) return;
    setBusy(true);
    hapticLight();
    const allowed = await requestNotificationPermission().catch(() => false);
    useNotificationOnboardingStore
      .getState()
      .setPendingWelcomeContextNotification(allowed);
    useAdhanSettingsStore.getState().setMasterEnabled(allowed);
    usePrayerReminderStore.getState().setMasterEnabled(allowed);
    dismiss();
    setBusy(false);
  };
  return (
    <View style={[s.card, { backgroundColor: c.soft }]}>
      <View style={s.row}>
        <BellRing size={19} color={c.accent} />
        <Text style={[s.title, { color: c.ink }]}>Prayer reminders</Text>
        <MotionPressable
          style={s.close}
          onPress={dismiss}
          disabled={busy}
          accessibilityLabel="Maybe later"
        >
          <X size={19} color={c.ink} />
        </MotionPressable>
      </View>
      <Text style={[s.body, { color: c.ink }]}>
        Get an alert when it’s time to pray.
      </Text>
      <View style={s.actions}>
        <MotionPressable
          onPress={enable}
          disabled={busy}
          accessibilityRole="button"
          style={[s.button, { backgroundColor: c.accent }]}
        >
          <Text style={[s.label, { color: c.surface }]}>
            {busy ? 'Requesting…' : 'Enable alerts'}
          </Text>
        </MotionPressable>
        <MotionPressable
          onPress={() => {
            dismiss();
            tabs?.navigate('ProfileTab', {
              screen: 'AdhanSettings',
              initial: false,
            });
          }}
          disabled={busy}
          style={s.button}
        >
          <Text style={[s.label, { color: c.accent }]}>Customize</Text>
        </MotionPressable>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  card: {
    borderRadius: 23,
    marginTop: 15,
    paddingHorizontal: 18,
    paddingTop: 4,
    paddingBottom: 16,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  close: {
    height: 48,
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -13,
  },
  title: {
    flex: 1,
    ...getFontConfig(fontFamilies.headline, '800'),
    fontSize: 17,
  },
  body: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 14,
    lineHeight: 21,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 7,
    marginTop: 14,
  },
  button: {
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    minHeight: 48,
  },
  label: { ...getFontConfig(fontFamilies.body, '700'), fontSize: 14 },
});

import { useState } from 'react';
import {
  StyleSheet,
  Switch,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  Bell,
  Languages,
  LogOut,
  Moon,
  Smartphone,
  Sun,
  SunMoon,
  Volume2,
} from 'lucide-react-native';
import DeviceInfo from 'react-native-device-info';
import { MotionPressable } from '../../components/atoms/MotionPressable';
import { AppAlert } from '../../components/organisms/AppAlert/AppAlert';
import type { ProfileStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { useQuranProgressStore } from '../../store/quranProgressStore';
import { useSkyNight } from '../../theme/skyNightStore';
import { useThemeStore } from '../../store/themeStore';
import { useThemePalette } from '../../theme/useThemePalette';
import { hapticMedium } from '../../utils/appHaptics';
import { useHomeTheme } from '../home/homeTheme';
import { ReplayOnboardingButton } from '../onboarding/ReplayOnboardingButton';
import {
  TranslationOptionsSheet,
  editionNames,
} from '../quran/components/TranslationControl';
import { getSurahReaderColors } from '../../services/quran/surahReaderAppearance';
import { ProfileRow, profileType as textStyle } from './ProfileRow';

const APP_VERSION = DeviceInfo.getVersion();
type Nav = NativeStackNavigationProp<ProfileStackParamList, 'ProfileMain'>;
const themes = [
  ['auto', 'Auto', SunMoon, 'Sync with sun'],
  ['light', 'Light', Sun, 'Always use the light theme.'],
  ['dark', 'Dark', Moon, 'Always use the dark theme.'],
  ['system', 'System', Smartphone, 'Follows the appearance of your device.'],
] as const;

export function AppearanceSettings() {
  const c = useHomeTheme();
  const preference = useThemeStore(st => st.preference);
  const phase = useSkyNight(st =>
    preference === 'auto' ? st.solar?.phase : null,
  );
  const approximate = useSkyNight(
    st => preference === 'auto' && st.approximate,
  );
  const setPreference = useThemeStore(st => st.setPreference);
  const { width, fontScale } = useWindowDimensions();
  const narrow = width / fontScale < 354;
  return (
    <View style={[s.group, { borderColor: c.line }]}>
      <Text
        accessibilityRole="header"
        style={[textStyle.section, { color: c.ink }]}
      >
        Appearance
      </Text>
      <View style={s.choices} accessibilityRole="radiogroup">
        {themes.map(([id, label, Icon]) => {
          const checked = id === preference;
          const color = checked ? c.accent : c.muted;
          return (
            <MotionPressable
              key={id}
              style={[
                s.theme,
                narrow && s.narrow,
                {
                  backgroundColor: checked ? c.soft : c.surface,
                  borderColor: checked ? c.accent : c.line,
                },
              ]}
              accessibilityRole="radio"
              accessibilityLabel={id === 'auto' ? 'Auto, sync with sun' : label}
              accessibilityState={{ checked }}
              onPress={() => {
                if (!checked) {
                  hapticMedium();
                  setPreference(id);
                }
              }}
            >
              <Icon size={21} color={color} strokeWidth={1.8} />
              <Text style={[textStyle.label, { color }]}>{label}</Text>
            </MotionPressable>
          );
        })}
      </View>
      <Text style={[textStyle.detail, { color: c.muted }]}>
        {preference === 'auto' && phase
          ? `${phase} · ${
              approximate
                ? 'Using local clock until sun times are available.'
                : 'Synced with local sunrise and sunset.'
            }`
          : themes.find(([id]) => id === preference)?.[3]}
      </Text>
    </View>
  );
}

export function QuranSettings() {
  const c = useHomeTheme();
  const { scheme, solar } = useThemePalette();
  const enabled = useQuranProgressStore(st => st.showTranslation);
  const language = useQuranProgressStore(st => st.translationLanguage);
  const setEnabled = useQuranProgressStore(st => st.setShowTranslation);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Text
        accessibilityRole="header"
        style={[textStyle.section, s.heading, { color: c.ink }]}
      >
        Quran
      </Text>
      <View style={s.switchRow}>
        <View style={s.grow}>
          <Text style={[textStyle.title, { color: c.ink }]}>
            Show translation
          </Text>
          <Text style={[textStyle.detail, { color: c.muted }]}>
            Below each ayah in the reader
          </Text>
        </View>
        <Switch
          accessibilityLabel="Show translation"
          value={enabled}
          trackColor={{ false: c.line, true: c.soft }}
          thumbColor={enabled ? c.accent : c.muted}
          onValueChange={value => {
            hapticMedium();
            setEnabled(value);
          }}
        />
      </View>
      <ProfileRow
        icon={Languages}
        title="Translation language"
        detail={editionNames[language]}
        onPress={() => setOpen(true)}
      />
      {open && (
        <TranslationOptionsSheet
          colors={solar?.reader ?? getSurahReaderColors(scheme)}
          close={() => setOpen(false)}
        />
      )}
    </>
  );
}

export function PrayerSettings() {
  const nav = useNavigation<Nav>();
  const c = useHomeTheme();
  return (
    <>
      <Text
        accessibilityRole="header"
        style={[textStyle.section, s.heading, { color: c.ink }]}
      >
        Prayer and reminders
      </Text>
      <ProfileRow
        icon={Volume2}
        title="Adhan"
        detail="Prayer alerts and sounds"
        onPress={() => nav.navigate('AdhanSettings')}
      />
      <ProfileRow
        icon={Bell}
        gold
        title="Reminders and Ramadan"
        detail="Quran, prayer streaks, Suhoor and Iftar"
        onPress={() => nav.navigate('NotificationPreferences')}
      />
    </>
  );
}

export function AccountSettings() {
  const c = useHomeTheme();
  const { colors } = useThemePalette();
  const signOut = useAuthStore(st => st.signOut);
  const signedIn = useAuthStore(st => !!st.firebaseUser);
  const confirmSignOut = () =>
    AppAlert.show(
      'Sign out?',
      signedIn
        ? 'This ends your Sazda session on this device.'
        : 'This ends your guest session on this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign out', style: 'destructive', onPress: () => signOut() },
      ],
      { variant: 'confirmation' },
    );
  return (
    <>
      <Text
        accessibilityRole="header"
        style={[textStyle.section, s.heading, { color: c.ink }]}
      >
        Account
      </Text>
      <MotionPressable
        accessibilityLabel="Sign out"
        onPress={confirmSignOut}
        style={[s.signout, { borderColor: c.line }]}
      >
        <LogOut color={colors.error} size={20} />
        <Text style={[textStyle.title, { color: colors.error }]}>Sign out</Text>
      </MotionPressable>
      <View style={s.footer}>
        <ReplayOnboardingButton color={c.accent} />
        <Text style={[textStyle.detail, { color: c.muted }]}>
          Sazda v{APP_VERSION}
        </Text>
        <Text style={[textStyle.detail, { color: c.muted }]}>
          App developed by farukhchenda
        </Text>
      </View>
    </>
  );
}

const s = StyleSheet.create({
  group: {
    gap: 12,
    paddingVertical: 19,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  theme: {
    flex: 1,
    gap: 9,
    minHeight: 76,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  narrow: { flexBasis: '45%', flexGrow: 1, minHeight: 58 },
  heading: { marginTop: 18 },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingTop: 16,
    paddingBottom: 5,
  },
  grow: { flex: 1, gap: 4 },
  signout: {
    minHeight: 64,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  footer: { paddingTop: 12, gap: 4, alignItems: 'center' },
});

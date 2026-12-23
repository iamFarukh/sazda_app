import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { TrueSheet } from '@lodev09/react-native-true-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import Animated, {
  FadeIn,
  FadeInRight,
  Easing,
  useReducedMotion,
} from 'react-native-reanimated';
import {
  ChevronLeft,
  ChevronRight,
  Check,
  MapPin,
  Navigation,
  X,
  Clock3,
  Sun,
} from 'lucide-react-native';
import { useTrueSheetOpenSync } from '../../../hooks/useTrueSheetOpenSync';
import { usePrayerLocationStore } from '../../../store/prayerLocationStore';
import {
  methods,
  schools,
  automatic,
  resolveCalculation,
} from '../../../features/prayerCalc/regional';
import { localDayTimings } from '../../../features/prayerCalc';
import {
  prayerDayQuery,
  type PrayerTimingsDay,
} from '../../../services/prayerTimesApi';
import { formatHhmmTo12h } from '../../../utils/prayerTimesDisplay';
import { sanctuary, useHomeTheme } from '../../../screens/home/homeTheme';
import { fontFamilies, getFontConfig } from '../../../theme/typography';
import { motion } from '../../../theme/motion';
import { hapticLight } from '../../../utils/appHaptics';
import { MotionPressable } from '../../atoms/MotionPressable';

type Props = {
  visible: boolean;
  onClose: () => void;
  busy: boolean;
  onUseCurrentLocation: () => void;
  actionLabel: string;
  status: string;
  error: string | null;
  day: string;
  currentTimes: PrayerTimingsDay | null;
};

type Page = 'overview' | 'method' | 'asrMadhab';
const titles = {
  overview: 'Prayer settings',
  method: 'Calculation method',
  asrMadhab: 'Asr time',
};
const methodKeys = Object.keys(methods) as (keyof typeof methods)[];

export function LocationSettingsSheet({
  visible,
  onClose,
  busy,
  onUseCurrentLocation,
  actionLabel,
  status,
  error,
  day,
  currentTimes,
}: Props) {
  const c = useHomeTheme();
  const { height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const ref = useRef<TrueSheet>(null);
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const saved = usePrayerLocationStore(s => s.saved);
  const preferences = usePrayerLocationStore(s => s.preferences);
  const setPreferences = usePrayerLocationStore(s => s.setPreferences);
  const [draft, setDraft] = useState(preferences);
  const [page, setPage] = useState<Page>('overview');
  const overview = page === 'overview';
  const dirty =
    draft.method !== preferences.method ||
    draft.asrMadhab !== preferences.asrMadhab;
  useEffect(() => {
    if (visible) {
      setDraft(preferences);
      setPage('overview');
      scroller.current?.scrollTo({ y: 0, animated: false });
    }
  }, [visible, preferences]);
  const didDismiss = useTrueSheetOpenSync(ref, visible, onClose);
  const go = (next: Page) => {
    scroller.current?.scrollTo({ y: 0, animated: false });
    setPage(next);
  };
  const save = () => {
    if (dirty) {
      hapticLight();
      setPreferences(draft);
    }
    onClose();
  };
  const regional = resolveCalculation(automatic, saved?.countryCode);
  const calc = useMemo(
    () => resolveCalculation(draft, saved?.countryCode),
    [draft, saved],
  );
  // Preview an edit without changing any scheduled notifications until Save.
  const preview = useQuery(
    prayerDayQuery(
      saved && { lat: saved.latitude, lon: saved.longitude },
      day,
      calc,
      visible && overview && dirty,
    ),
  );
  const sampleTimes = useMemo(() => {
    if (!dirty) return currentTimes;
    if (!overview || !saved) return null;
    if (preview.data) return preview.data;
    const [d, m, y] = day.split('-').map(Number);
    return localDayTimings(new Date(y, m - 1, d), saved, calc);
  }, [dirty, currentTimes, overview, saved, preview.data, day, calc]);
  const choices =
    page === 'method'
      ? [
          {
            key: 'auto' as const,
            name: 'Automatic',
            detail: methods[regional.method].name,
          },
          ...methodKeys.map(key => ({ key, ...methods[key] })),
        ]
      : [
          {
            key: 'auto' as const,
            name: 'Automatic',
            detail: schools[regional.asrMadhab],
          },
          {
            key: 'shafi' as const,
            name: 'Standard',
            detail: 'Shafi’i, Maliki and Hanbali · Earlier Asr',
          },
          { key: 'hanafi' as const, name: 'Hanafi', detail: 'Later Asr' },
        ];
  const entries = [
    {
      page: 'method' as const,
      title: 'Calculation method',
      Icon: Clock3,
      value: methods[calc.method].name,
    },
    {
      page: 'asrMadhab' as const,
      title: 'Asr madhhab',
      Icon: Sun,
      value: schools[calc.asrMadhab],
    },
  ];
  const fade = reduced ? undefined : FadeIn.duration(230);
  return (
    <TrueSheet
      ref={ref}
      name="location-settings"
      detents={[
        Math.min(
          0.9,
          (550 * Math.min(1.4, fontScale) + insets.bottom) / height,
        ),
      ]}
      cornerRadius={30}
      backgroundColor={c.paper}
      scrollable
      dimmed
      grabber={false}
      insetAdjustment="never"
      onDidDismiss={didDismiss}
    >
      <View style={[s.handle, { backgroundColor: c.muted }]} />
      <View style={s.top}>
        <MotionPressable
          style={s.hit}
          accessibilityLabel={
            overview ? 'Close prayer settings' : 'Back to prayer settings'
          }
          onPress={overview ? onClose : () => go('overview')}
        >
          {overview ? (
            <X size={21} color={c.ink} />
          ) : (
            <ChevronLeft size={25} color={c.ink} />
          )}
        </MotionPressable>
        <Animated.Text
          key={page}
          accessibilityRole="header"
          entering={fade}
          adjustsFontSizeToFit
          numberOfLines={1}
          style={[s.heading, { color: c.ink }]}
        >
          {titles[page]}
        </Animated.Text>
        <View style={s.hit} />
      </View>
      <ScrollView
        ref={scroller}
        nestedScrollEnabled
        contentContainerStyle={[
          s.content,
          { paddingBottom: Math.max(18, insets.bottom) + 10 },
        ]}
      >
        <Animated.View
          key={page}
          entering={
            overview || reduced
              ? fade
              : FadeInRight.duration(310)
                  .withInitialValues({ transform: [{ translateX: 16 }] })
                  .easing(Easing.bezier(...motion.soft))
          }
        >
          {overview ? (
            <>
              <View style={s.place}>
                <View style={s.row}>
                  <MapPin size={21} color={sanctuary.accent} />
                  <View style={s.copy}>
                    <Text style={s.city}>
                      {saved?.city ?? 'Set your location'}
                    </Text>
                    <Text style={s.locationNote}>
                      {busy ? 'Finding location…' : status}
                    </Text>
                  </View>
                  <MotionPressable
                    accessibilityLabel={actionLabel}
                    disabled={busy}
                    accessibilityState={{ busy, disabled: busy }}
                    onPress={onUseCurrentLocation}
                    style={s.refresh}
                  >
                    {busy ? (
                      <ActivityIndicator color={sanctuary.accent} />
                    ) : (
                      <Navigation size={16} color={sanctuary.accent} />
                    )}
                    <Text style={s.refreshText}>
                      {actionLabel === 'Refresh location'
                        ? 'Refresh'
                        : actionLabel}
                    </Text>
                  </MotionPressable>
                </View>
                {!!error && (
                  <Text accessibilityRole="alert" style={s.error}>
                    {error}
                  </Text>
                )}
                {!!saved && (
                  <View style={s.preview}>
                    {(['Fajr', 'Asr', 'Isha'] as const).map(name => (
                      <View key={name} style={s.sample}>
                        <Text style={s.locationNote}>{name}</Text>
                        <Animated.Text
                          entering={fade}
                          key={sampleTimes?.[name]}
                          style={s.sampleTime}
                        >
                          {sampleTimes
                            ? formatHhmmTo12h(sampleTimes[name])
                            : '—'}
                        </Animated.Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
              {!!saved &&
                dirty &&
                !preview.data &&
                (preview.isError || preview.isPaused) && (
                  <Text style={[s.note, { color: c.muted }]}>
                    {sampleTimes
                      ? 'Offline preview calculated on this device.'
                      : 'Preview unavailable for this location.'}
                  </Text>
                )}
              <View style={[s.panel, { backgroundColor: c.surface }]}>
                {entries.map(({ page: target, title, Icon, value }, index) => (
                  <MotionPressable
                    key={target}
                    onPress={() => go(target)}
                    style={[
                      s.row,
                      s.setting,
                      index > 0 && s.divider,
                      { borderTopColor: c.line },
                    ]}
                  >
                    <Icon size={21} color={c.accent} />
                    <View style={s.copy}>
                      <Text style={[s.name, { color: c.ink }]}>{title}</Text>
                      <Text style={[s.detail, { color: c.muted }]}>
                        {draft[target] === 'auto' ? 'Auto · ' : ''}
                        {value}
                      </Text>
                    </View>
                    <ChevronRight size={19} color={c.muted} />
                  </MotionPressable>
                ))}
              </View>
              <Text style={[s.note, { color: c.muted }]}>
                {saved?.countryCode
                  ? 'Auto follows your location.'
                  : 'Auto uses your device time zone until your country is available.'}{' '}
                Choose either setting manually to match your local mosque.
              </Text>
              <MotionPressable
                onPress={save}
                style={[s.save, { backgroundColor: c.accent }]}
              >
                <Text style={[s.name, { color: c.paper }]}>
                  {dirty ? 'Save changes' : 'Done'}
                </Text>
              </MotionPressable>
            </>
          ) : (
            <>
              <Text style={[s.intro, { color: c.muted }]}>
                {page === 'method'
                  ? 'This sets how prayer times are calculated, especially Fajr and Isha.'
                  : 'These two calculation rules affect Asr only. Choose the one you follow.'}
              </Text>
              {choices.map(({ key, name, detail }) => {
                const checked = draft[page] === key;
                return (
                  <MotionPressable
                    key={key}
                    accessibilityRole="radio"
                    accessibilityState={{ checked }}
                    style={[
                      s.row,
                      s.option,
                      checked && { backgroundColor: c.soft },
                    ]}
                    onPress={() => {
                      hapticLight();
                      setDraft(prev => ({ ...prev, [page]: key }));
                      go('overview');
                    }}
                  >
                    <View style={s.copy}>
                      <Text
                        style={[s.name, { color: checked ? c.accent : c.ink }]}
                      >
                        {name}
                      </Text>
                      {detail !== name && (
                        <Text style={[s.detail, { color: c.muted }]}>
                          {detail}
                        </Text>
                      )}
                    </View>
                    {checked && <Check size={21} color={c.accent} />}
                  </MotionPressable>
                );
              })}
            </>
          )}
        </Animated.View>
      </ScrollView>
    </TrueSheet>
  );
}
const s = StyleSheet.create({
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    opacity: 0.35,
    alignSelf: 'center',
    marginTop: 11,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 5,
    paddingBottom: 12,
  },
  heading: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    fontSize: 28,
    includeFontPadding: false,
    textAlign: 'center',
    flex: 1,
  },
  hit: {
    height: 46,
    width: 46,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: {
    paddingHorizontal: 20,
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  copy: { flex: 1, gap: 3 },
  place: { padding: 17, backgroundColor: sanctuary.paper, borderRadius: 23 },
  city: {
    ...getFontConfig(fontFamilies.headline, '700'),
    fontSize: 17,
    color: sanctuary.ink,
  },
  locationNote: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 12,
    color: sanctuary.muted,
  },
  refresh: {
    borderRadius: 23,
    minHeight: 44,
    paddingHorizontal: 12,
    gap: 7,
    alignItems: 'center',
    flexDirection: 'row',
    backgroundColor: sanctuary.soft,
    maxWidth: '47%',
  },
  refreshText: {
    ...getFontConfig(fontFamilies.body, '700'),
    color: sanctuary.accent,
    fontSize: 12,
    flexShrink: 1,
  },
  error: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 13,
    color: sanctuary.accent,
    marginTop: 10,
  },
  preview: {
    flexDirection: 'row',
    borderTopColor: sanctuary.line,
    borderTopWidth: 1,
    marginTop: 15,
    paddingTop: 13,
  },
  sample: { flex: 1, alignItems: 'center', gap: 3 },
  sampleTime: {
    ...getFontConfig(fontFamilies.headline, '700'),
    fontSize: 15,
    color: sanctuary.ink,
    textAlign: 'center',
  },
  panel: { marginTop: 16, borderRadius: 22, paddingHorizontal: 17 },
  setting: { minHeight: 75, paddingVertical: 12 },
  divider: { borderTopWidth: 1 },
  name: { ...getFontConfig(fontFamilies.body, '700'), fontSize: 15 },
  detail: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 13,
    lineHeight: 19,
  },
  note: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 13,
    lineHeight: 20,
    marginVertical: 15,
    paddingHorizontal: 4,
  },
  save: {
    minHeight: 53,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  intro: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 14,
    lineHeight: 21,
    paddingHorizontal: 12,
    marginBottom: 16,
  },
  option: { padding: 14, borderRadius: 17, minHeight: 58 },
});

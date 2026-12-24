import { useThemePalette } from '../../theme/useThemePalette';
import { useRef, type ComponentRef } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useScrollToTop } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  ArrowLeft,
  Camera,
  CircleHelp,
  Infinity as InfinityIcon,
  MapPin,
  RefreshCw,
  LocateFixed,
} from 'lucide-react-native';
import { FocusedStatusBar } from '../../components/atoms/FocusedStatusBar';
import { MotionPressable } from '../../components/atoms/MotionPressable';
import { AppAlert } from '../../components/organisms/AppAlert/AppAlert';
import { usePrayerLocation } from '../../hooks/usePrayerTimesHome';
import type { QiblaStackParamList } from '../../navigation/types';
import { useNavigateMainTab } from '../../navigation/useNavigateMainTab';
import { getFontConfig, fontFamilies } from '../../theme/typography';
import {
  KAABA_LAT,
  KAABA_LON,
  bearingToIntercardinal,
  bearingToKaaba,
  formatDistanceKm,
  haversineKm,
} from '../../utils/qiblaBearing';
import { sanctuary as sky, useHomeTheme } from '../home/homeTheme';
import { QiblaDial } from './QiblaDial';

function calibrate() {
  AppAlert.show(
    'Calibrate compass',
    'Move away from magnets, metal surfaces and speakers. Slowly trace a figure eight with your phone a few times, then hold it flat with the screen facing up.',
    undefined,
    { variant: 'info' },
  );
}

export function QiblaScreen() {
  const { solar } = useThemePalette();
  const nav = useNavigation<NativeStackNavigationProp<QiblaStackParamList>>();
  const goTab = useNavigateMainTab();
  const c = useHomeTheme();
  const { top, left, right } = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(scroll);
  const gutter = Math.max(left, right, 18);
  const size = Math.floor(
    Math.min(width - gutter * 2, Math.max(216, height * 0.385), 382),
  );
  const {
    coords,
    locationStatus,
    locationAction,
    locationCityLabel,
    locating,
    locationError,
    requestLocation,
  } = usePrayerLocation();
  const bearing = coords ? bearingToKaaba(coords.lat, coords.lon) : null;
  const narrow = width / fontScale < 350;
  function back() {
    if (nav.canGoBack()) nav.goBack();
    else goTab('HomeTab');
  }
  return (
    <View style={[s.fill, { backgroundColor: c.paper }]}>
      <FocusedStatusBar barStyle="light-content" />
      <View
        style={[
          s.header,
          solar && { backgroundColor: solar.sky },
          { paddingTop: top + 4, paddingHorizontal: gutter - 6 },
        ]}
      >
        <MotionPressable style={s.hit} accessibilityLabel="Back" onPress={back}>
          <ArrowLeft size={23} color={sky.ink} />
        </MotionPressable>
        <Text accessibilityRole="header" style={s.title}>
          Qibla finder
        </Text>
        <MotionPressable
          style={[s.hit, s.help]}
          accessibilityLabel="How to find Qibla"
          onPress={() =>
            AppAlert.show(
              'Finding Qibla',
              'Keep your phone flat, screen up. Turn until the gold diamond reaches the top of the dial. Hold within 5° for a moment to see the green check.\n\nIn camera view, hold the phone upright and turn your body to centre the marker.',
              undefined,
              { variant: 'info' },
            )
          }
        >
          <CircleHelp size={22} color={sky.accent} />
        </MotionPressable>
      </View>
      <ScrollView
        ref={scroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.content}
      >
        <View style={[s.sky, solar?.header, { paddingHorizontal: gutter }]}>
          {coords && bearing !== null ? (
            <>
              <MotionPressable
                style={s.place}
                disabled={locating}
                onPress={requestLocation}
                accessibilityLabel={`${locationCityLabel}, ${locationStatus}. ${locationAction}`}
              >
                <MapPin size={16} color={sky.accent} />
                <Text style={s.city} numberOfLines={2}>
                  {locating ? 'Updating location…' : locationCityLabel}
                </Text>
                <RefreshCw size={14} color={sky.muted} />
              </MotionPressable>
              {locationError && !locating && (
                <Text style={s.message}>{locationError}</Text>
              )}
              <QiblaDial
                lat={coords.lat}
                lon={coords.lon}
                bearing={bearing}
                size={size}
              />
            </>
          ) : (
            <View style={s.missing}>
              <LocateFixed size={48} color={sky.accent} />
              <Text style={s.missingTitle}>
                {locating ? 'Finding your location…' : 'Set your location'}
              </Text>
              <Text style={s.message}>
                {locationError ||
                  'Your location determines the direction to Makkah.'}
              </Text>
              {!locating && (
                <MotionPressable
                  style={[s.action, s.locate]}
                  onPress={requestLocation}
                >
                  <Text style={s.locateLabel}>
                    {locationError ? 'Try again' : locationAction}
                  </Text>
                </MotionPressable>
              )}
            </View>
          )}
        </View>
        <View style={[s.junction, solar && { backgroundColor: sky.paper }]}>
          <View style={[s.curve, { backgroundColor: c.paper }]} />
        </View>
        <View style={[s.paper, { paddingHorizontal: gutter }]}>
          {coords && bearing !== null && (
            <>
              <View style={s.details}>
                <View style={s.stat}>
                  <Text style={[s.label, { color: c.muted }]}>
                    True bearing
                  </Text>
                  <Text style={[s.value, { color: c.ink }]}>
                    {Math.round(bearing) % 360}°{' '}
                    {bearingToIntercardinal(bearing)}
                  </Text>
                </View>
                <View style={[s.divider, { backgroundColor: c.line }]} />
                <View style={s.stat}>
                  <Text style={[s.label, { color: c.muted }]}>
                    Distance to Kaaba
                  </Text>
                  <Text style={[s.value, { color: c.ink }]}>
                    {formatDistanceKm(
                      haversineKm(coords.lat, coords.lon, KAABA_LAT, KAABA_LON),
                    )}
                  </Text>
                </View>
              </View>
              <View style={[s.actions, narrow && s.stacked]}>
                <MotionPressable
                  style={[s.action, { backgroundColor: c.soft }]}
                  onPress={calibrate}
                  accessibilityLabel="How to calibrate the compass"
                >
                  <InfinityIcon size={22} color={c.accent} />
                  <Text style={[s.actionText, { color: c.accent }]}>
                    Calibrate
                  </Text>
                </MotionPressable>
                <MotionPressable
                  style={[s.action, { backgroundColor: c.accent }]}
                  onPress={() => nav.navigate('QiblaAR')}
                  accessibilityLabel="Camera view"
                >
                  <Camera size={20} color={c.paper} />
                  <Text style={[s.actionText, { color: c.paper }]}>
                    Camera view
                  </Text>
                </MotionPressable>
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const body = getFontConfig(fontFamilies.body, '600');
const bold = getFontConfig(fontFamilies.body, '700');
const numerals = getFontConfig(fontFamilies.headline, '800');
const ink = '#082432';
const s = StyleSheet.create({
  fill: { flex: 1 },
  header: {
    backgroundColor: ink,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingBottom: 5,
  },
  hit: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  help: {
    backgroundColor: sky.surface,
    borderWidth: 1,
    borderColor: sky.line,
  },
  title: {
    ...numerals,
    fontSize: 23,
    color: sky.ink,
    flex: 1,
    textAlign: 'center',
    letterSpacing: -0.5,
  },
  content: { paddingBottom: 28 },
  sky: { backgroundColor: ink, alignItems: 'center' },
  place: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingBottom: 6,
    paddingHorizontal: 15,
  },
  city: { ...body, fontSize: 15, color: sky.muted, flexShrink: 1 },
  missing: {
    alignItems: 'center',
    paddingVertical: 44,
    gap: 16,
    maxWidth: 420,
  },
  missingTitle: { ...bold, fontSize: 22, textAlign: 'center', color: sky.ink },
  message: {
    ...body,
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
    color: sky.muted,
  },
  locate: { backgroundColor: sky.accent, paddingHorizontal: 24 },
  locateLabel: { ...bold, fontSize: 16, color: sky.paper },
  junction: { backgroundColor: ink },
  curve: { height: 24, borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  paper: { width: '100%', maxWidth: 700, alignSelf: 'center' },
  details: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, gap: 4, alignItems: 'center' },
  divider: { width: 1, marginVertical: 4 },
  label: { ...body, fontSize: 14, textAlign: 'center' },
  value: {
    ...numerals,
    fontSize: 23,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  actions: { flexDirection: 'row', gap: 12, marginVertical: 20 },
  stacked: { flexDirection: 'column' },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexGrow: 1,
    flexShrink: 1,
    minHeight: 52,
    borderRadius: 27,
    paddingVertical: 10,
    gap: 9,
  },
  actionText: { ...bold, fontSize: 15, flexShrink: 1 },
});

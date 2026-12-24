import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  useAppState,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, useCameraDevice } from 'react-native-vision-camera';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { ArrowLeft, Camera as CameraIcon } from 'lucide-react-native';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import { useQiblaDirection } from '../../hooks/useQiblaDirection';
import { usePrayerLocation } from '../../hooks/usePrayerTimesHome';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import { sanctuary as sky } from '../home/homeTheme';
import {
  bearingToKaaba,
  bearingToIntercardinal,
} from '../../utils/qiblaBearing';
import { AlignmentHalo, DirectionGuide, hasHeading } from './QiblaDial';

function CameraGuide({ lat, lon }: { lat: number; lon: number }) {
  const bearing = bearingToKaaba(lat, lon);
  const { direction, angle } = useQiblaDirection(lat, lon, bearing, true);
  const aligned = direction.status === 'aligned';
  const color = aligned ? '#87F3C1' : sky.accent;
  // A horizontal sight avoids suggesting the user should tilt the phone
  // down or upside down when the target is behind them.
  const marker = useAnimatedStyle(() => {
    const delta = ((((bearing - angle.value + 180) % 360) + 360) % 360) - 180;
    return {
      transform: [{ translateX: Math.max(-102, Math.min(102, delta * 3)) }],
    };
  });
  return (
    <>
      <View style={s.sightArea} pointerEvents="none">
        <View style={s.track}>
          <View style={s.line} />
          <View style={[s.target, { borderColor: color }]}>
            <AlignmentHalo aligned={aligned} />
          </View>
          {hasHeading(direction.status) && direction.status !== 'around' && (
            <Animated.View style={[s.marker, marker]}>
              <View style={[s.diamond, { backgroundColor: color }]} />
            </Animated.View>
          )}
        </View>
      </View>
      <View style={s.panel}>
        <Text style={s.bearing}>
          Qibla · {Math.round(bearing) % 360}° {bearingToIntercardinal(bearing)}
        </Text>
        <DirectionGuide direction={direction} camera />
      </View>
    </>
  );
}

export function QiblaARScreen() {
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const appState = useAppState();

  const [preview, setPreview] = useState(false);

  const [permission, setPermission] = useState(() =>
    Camera.getCameraPermissionStatus(),
  );
  const [requesting, setRequesting] = useState(false);
  const [cameraError, setCameraError] = useState(false);
  const hasPermission = permission === 'granted';
  // Android can report "denied" even before the very first permission dialog.
  const [deniedHere, setDeniedHere] = useState(false);
  const canRequest =
    permission === 'not-determined' ||
    (Platform.OS === 'android' && permission === 'denied' && !deniedHere);
  const device = useCameraDevice('back');
  const { coords } = usePrayerLocation();
  const active = isFocused && appState === 'active';
  const ready = !!device && hasPermission && !cameraError && !!coords;

  useEffect(() => {
    if (active) setPermission(Camera.getCameraPermissionStatus());
  }, [active]);

  useEffect(() => {
    if (!active || !ready) setPreview(false);
    if (!active || !hasPermission || !coords || preview || cameraError) return;
    const timeout = setTimeout(
      () => setCameraError(true),
      device ? 8000 : 3500,
    );
    return () => clearTimeout(timeout);
  }, [active, cameraError, coords, device, hasPermission, preview, ready]);

  const retry = async () => {
    setRequesting(true);
    try {
      if (canRequest) {
        const result = await Camera.requestCameraPermission();
        setDeniedHere(result === 'denied');
        setPermission(result);
      } else if (!hasPermission) {
        await Linking.openSettings();
      } else {
        setCameraError(false);
      }
    } catch {
      Alert.alert(
        'Camera access',
        'Check your camera permissions in device settings.',
      );
    } finally {
      setRequesting(false);
    }
  };

  if (!ready || !device || !coords) {
    const waiting = requesting || (hasPermission && !cameraError && !!coords);
    const message = !coords
      ? 'Set your location in Qibla Finder to use camera view.'
      : requesting
      ? 'Waiting for camera access…'
      : canRequest
      ? 'Allow access to see the Qibla marker over your surroundings.'
      : !hasPermission
      ? 'Enable camera access in settings to see the Qibla marker.'
      : cameraError
      ? 'The rear camera is unavailable. You can still use the compass.'
      : 'Starting the rear camera…';
    const action = canRequest
      ? 'Allow camera access'
      : !hasPermission
      ? 'Open settings'
      : 'Try again';
    return (
      <SafeAreaView style={[s.root, s.center]}>
        <CameraIcon size={42} color={sky.accent} />
        <Text style={s.title}>Camera view</Text>
        <Text style={s.message}>{message}</Text>
        {waiting ? (
          <ActivityIndicator color={sky.accent} />
        ) : (
          coords && (
            <Pressable
              accessibilityRole="button"
              onPress={retry}
              style={[s.button, s.primary]}
            >
              <Text style={s.primaryLabel}>{action}</Text>
            </Pressable>
          )
        )}
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.goBack()}
          style={s.button}
        >
          <Text style={s.backLabel}>Back to Qibla Finder</Text>
        </Pressable>
      </SafeAreaView>
    );
  }
  return (
    <View style={s.root}>
      <Camera
        style={StyleSheet.absoluteFill}
        device={device}
        isActive={active}
        onStarted={() => setPreview(true)}
        onStopped={() => setPreview(false)}
        onError={() => setCameraError(true)}
      />
      <SafeAreaView style={s.overlay}>
        <View style={s.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to Qibla Finder"
            style={s.back}
            onPress={() => navigation.goBack()}
          >
            <ArrowLeft size={23} color={sky.ink} />
          </Pressable>
          <Text style={s.title}>Camera view</Text>
          <View style={s.back} />
        </View>
        {active && preview ? (
          <CameraGuide lat={coords.lat} lon={coords.lon} />
        ) : (
          <ActivityIndicator style={s.sightArea} color={sky.accent} />
        )}
      </SafeAreaView>
    </View>
  );
}

const bold = getFontConfig(fontFamilies.headline, '700');
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#082432' },
  center: {
    padding: 24,
    gap: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...bold,
    color: sky.ink,
    fontSize: 21,
    textAlign: 'center',
    flexShrink: 1,
  },
  message: {
    ...getFontConfig(fontFamilies.body, '500'),
    color: sky.muted,
    fontSize: 16,
    lineHeight: 24,
    maxWidth: 320,
    textAlign: 'center',
  },
  button: {
    paddingHorizontal: 22,
    minHeight: 50,
    borderRadius: 25,
    justifyContent: 'center',
  },
  primary: { backgroundColor: sky.accent },
  primaryLabel: { ...bold, color: sky.paper, fontSize: 16 },
  backLabel: { ...bold, color: sky.ink, fontSize: 16 },
  overlay: { flex: 1, backgroundColor: '#041C2530' },
  header: {
    marginHorizontal: 16,
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#082432E8',
    borderRadius: 28,
    padding: 4,
  },
  back: {
    height: 48,
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sightArea: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  track: {
    width: 248,
    height: 64,
    backgroundColor: '#082432CE',
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  line: { height: 1, width: 206, backgroundColor: sky.muted },
  target: {
    position: 'absolute',
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 2,
    backgroundColor: sky.paper,
  },
  marker: { position: 'absolute' },
  diamond: {
    height: 16,
    width: 16,
    transform: [{ rotate: '45deg' }],
    borderColor: sky.paper,
    borderWidth: 1,
  },
  panel: {
    margin: 16,
    borderRadius: 26,
    backgroundColor: '#082432F5',
    paddingHorizontal: 12,
    paddingTop: 18,
  },
  bearing: { ...bold, color: sky.accent, fontSize: 16, textAlign: 'center' },
});

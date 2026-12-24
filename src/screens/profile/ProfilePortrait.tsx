import { memo, useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  useReducedMotion,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { sanctuary as sky } from '../home/homeTheme';
import { motion } from '../../theme/motion';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import { phase } from '../onboarding/journeyMotion';

// One path per band keeps the intricate frame independent of the photograph.
function band(radius: number, tip: number, offset: number) {
  const points = Array.from({ length: 32 }, (_, i) => {
    const angle = ((i + offset) * Math.PI) / 16;
    const r = i % 2 ? radius : tip;
    return [Math.cos(angle) * r, Math.sin(angle) * r]
      .map(x => x.toFixed(2))
      .join(' ');
  });
  return 'M' + points.join('L') + 'Z';
}
const outer = band(67, 85, 0);
const inner = band(67, 81, 1);
const petals = band(56, 75, 0);
const gems = Array.from({ length: 16 }, (_, i) => {
  const a = (i * Math.PI) / 8;
  return `M${(Math.cos(a) * 80).toFixed(2)} ${(Math.sin(a) * 80 - 2).toFixed(
    2,
  )}l1.6 2 -1.6 2 -1.6 -2Z`;
}).join(' ');

const Ornament = memo(function OrnamentView() {
  return (
    <Svg width="100%" height="100%" viewBox="-94 -94 188 188">
      <Circle r={89} fill="none" stroke={sky.line} strokeDasharray="1 4" />
      <Path d={outer} fill="#174648" stroke="#BD985B" strokeWidth={1.2} />
      <Path d={inner} fill="none" stroke="#8FC5A9" strokeWidth={1.2} />
      <Path d={petals} fill="#206055" stroke="#EACA87" strokeWidth={1.1} />
      <Path d={gems} fill={sky.accent} />
      <Circle r={60} fill={sky.paper} stroke={sky.accent} strokeWidth={1.6} />
      <Circle r={55} stroke="#B88E52" fill="none" />
      <Path
        d="M-76 -77Q-75 -67 -68 -66Q-75 -65 -76 -55Q-77 -65 -84 -66Q-77 -67 -76 -77 M74 51Q75 62 84 63Q75 64 74 75Q73 64 64 63Q73 62 74 51"
        fill={sky.accent}
      />
    </Svg>
  );
});

export const ProfilePortrait = memo(function Portrait({
  name,
  photo,
  size,
  scroll,
}: {
  name: string;
  photo: string | null;
  size: number;
  scroll: SharedValue<number>;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const reduced = useReducedMotion();
  const arrival = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    arrival.value = reduced
      ? 1
      : withTiming(1, {
          duration: 560,
          easing: Easing.bezier(...motion.entrance),
        });
  }, [arrival, reduced]);
  const frame = useAnimatedStyle(() => {
    if (reduced) return {};
    const t = phase(scroll.value, 0, 166);
    return {
      opacity: 1 - t,
      transform: [
        { rotate: `${(arrival.value - 1) * 12 + t * 10}deg` },
        { scale: 0.92 + 0.08 * arrival.value },
      ],
    };
  });
  const face = useAnimatedStyle(() =>
    reduced
      ? {}
      : {
          opacity: 1 - phase(scroll.value, 30, 158),
          transform: [{ scale: 0.94 + 0.06 * arrival.value }],
        },
  );
  const diameter = Math.round(size * 0.55);
  return (
    <View
      style={[styles.wrap, { width: size, height: size }]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View
        style={[StyleSheet.absoluteFill, frame]}
        renderToHardwareTextureAndroid
        shouldRasterizeIOS
      >
        <Ornament />
      </Animated.View>
      <Animated.View
        style={[
          styles.face,
          { width: diameter, height: diameter, borderRadius: diameter / 2 },
          face,
        ]}
      >
        <Text
          style={[styles.initial, { fontSize: diameter * 0.47 }]}
          allowFontScaling={false}
        >
          {Array.from(name)[0]?.toUpperCase() || 'G'}
        </Text>
        {photo && photo !== failed && (
          <Image
            source={{ uri: photo }}
            onError={() => setFailed(photo)}
            style={StyleSheet.absoluteFill}
            accessibilityIgnoresInvertColors
          />
        )}
      </Animated.View>
    </View>
  );
});
const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  face: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: sky.surface,
    overflow: 'hidden',
  },
  initial: {
    ...getFontConfig(fontFamilies.headline, '800'),
    color: sky.ink,
    includeFontPadding: false,
  },
});

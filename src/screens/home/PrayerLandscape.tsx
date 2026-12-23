import { memo, useCallback, useEffect, useState } from 'react';
import {
  AppState,
  Image,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  useFrameCallback,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  type FrameInfo,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { landscapeOffset } from './homeHeaderMotion';
import type { Daylight } from '../../utils/prayerHeroAmbient';

type Props = {
  light: Daylight | null;
  live: Daylight | null;
  scroll: SharedValue<number>;
  silence: SharedValue<number>;
  artworkHeight: number;
  clockBottom?: SharedValue<number>;
  preview?: string;
};

// Group the two star fields by alpha to keep the native SVG trees small.
const starPaths = [1, 2].map(offset => {
  const paths = ['', '', '', '', ''];
  for (let i = 0; i < 38; i++) {
    const r = i % 9 === 0 ? 1.15 : 0.62;
    const x = (i * 97 + offset * 29) % 400;
    const y = (i * i * 17 + offset * 41) % 258;
    paths[i % 5] += `M${x - r} ${y}a${r} ${r} 0 1 0 ${
      2 * r
    } 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
  }
  return paths;
});
const Stars = memo(function StarField({ offset }: { offset: number }) {
  return (
    <Svg
      height="100%"
      width="100%"
      viewBox="0 0 400 260"
      preserveAspectRatio="none"
    >
      {starPaths[offset - 1].map((d, i) => (
        <Path key={i} d={d} fill="#FFF8CE" opacity={0.4 + 0.15 * i} />
      ))}
    </Svg>
  );
});
const Cloud = memo(function CloudBank() {
  return (
    <Svg viewBox="0 0 200 52" width="100%" height="100%">
      <Path
        d="M0 41Q12 33 31 34Q39 22 52 26Q64 2 93 17Q102 21 107 29Q121 21 138 32Q149 29 162 37L198 42Q103 38 0 41"
        fill="#FFFFFF"
        opacity=".48"
      />
      <Path
        d="M24 35Q44 29 54 31Q68 8 89 17Q69 4 51 26Q34 20 24 35M36 45Q99 39 173 44L137 45Z"
        fill="#FFFBE8"
        opacity=".7"
      />
    </Svg>
  );
});
const Birds = memo(function Flock() {
  return (
    <Svg width={64} height={33} viewBox="0 0 90 42">
      {[
        [2, 16],
        [37, 1],
        [60, 26],
        [29, 32],
      ].map(([x, y]) => (
        <Path
          key={x}
          transform={`translate(${x} ${y})`}
          d="M0 0Q9 0 12 5Q16 0 24 1Q16 3 12 10Q8 3 0 0Z"
          fill="#204E55"
        />
      ))}
    </Svg>
  );
});
// Batch strokes by opacity rather than mounting 62 SVG nodes per reflection.
const ripples = Array.from({ length: 4 }, (_, group) =>
  Array.from({ length: 62 }, (_, i) =>
    i % 4 === group
      ? `M${(i * 83) % 390} ${(i * i * 11 + i * 7) % 49}h${3 + ((i * 7) % 14)}`
      : '',
  ).join(''),
);
const Lights = memo(function LightTrails() {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 400 50"
      preserveAspectRatio="none"
    >
      {ripples.map((path, i) => (
        <Path
          key={i}
          d={path}
          stroke="#FFF4B5"
          strokeWidth={i % 2 ? 1 : 0.65}
          opacity={0.45 + 0.14 * i}
        />
      ))}
    </Svg>
  );
});
const Sun = memo(function SunDisc({ moon = false }: { moon?: boolean }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 160 160">
      <Defs>
        <RadialGradient id="aura" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop
            stopColor={moon ? '#FFFFCD' : '#FFF486'}
            stopOpacity={moon ? 0.4 : 1}
          />
          <Stop
            offset="0.46"
            stopColor={moon ? '#FEE0A5' : '#FFD06E'}
            stopOpacity={moon ? 0.14 : 0.43}
          />
          <Stop offset="1" stopColor="#FFDB91" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Circle cx="80" cy="80" r="80" fill="url(#aura)" />
      {moon ? (
        <Path fill="#FFF6C6" d="M79 55 A26 26 0 1 1 55 88 A23 23 0 0 0 79 55" />
      ) : (
        <Circle cx="80" cy="80" r="25" fill="#FFFED1" />
      )}
    </Svg>
  );
});
const day = require('../../assets/images/courtyard.png');
const lit = require('../../assets/images/courtyard-night.png');
const trees = require('../../assets/images/garden.png');
const treesLit = require('../../assets/images/garden-night.png');

function sky(light: Daylight | null) {
  return light
    ? `linear-gradient(to bottom, ${light.shade} 0%, ${light.middle} 55%, ${light.horizon} 74%)`
    : 'linear-gradient(to bottom, #092337, #244F70 44%, #BA8A76 78%)';
}

export const PrayerLandscape = memo(function Landscape({
  light,
  live,
  artworkHeight,
  clockBottom,
  silence,
  preview,
  scroll,
}: Props) {
  const [active, setActive] = useState(AppState.currentState === 'active');
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const moving = active && !reduced;
  useEffect(() => {
    const listener = AppState.addEventListener('change', state =>
      setActive(state === 'active'),
    );
    return () => listener.remove();
  }, []);
  // Only the clock and the painting follow a drag. Slow ambient layers
  // share one 30 Hz clock at the top, and stop entirely off the Home tab.
  const clock = useSharedValue(0);
  const frame = useSharedValue(height);
  const lastFrame = useSharedValue(0);
  const ambient = useFrameCallback(
    useCallback(
      ({ timestamp }: FrameInfo) => {
        'worklet';
        if (
          Math.abs(scroll.value) > 0.5 ||
          (silence.value > 0 && silence.value < 1)
        )
          return;
        const elapsed = timestamp - lastFrame.value;
        if (elapsed < 32) return;
        lastFrame.value = timestamp;
        clock.value = (clock.value + Math.min(elapsed, 50) / 180000) % 1;
      },
      [clock, lastFrame, scroll, silence],
    ),
    false,
  );
  // A focus effect pauses off the Home tab without re-rendering the scene.
  useFocusEffect(
    useCallback(() => {
      ambient.setActive(moving);
      return () => ambient.setActive(false);
    }, [moving, ambient]),
  );
  const sun = light?.sun ?? 0,
    night = light?.night ?? 1;
  const sunStrength = light?.sunVisible ?? 0;
  const moonStrength = light?.moonVisible ?? 0;
  const sunlight = useSharedValue(sunStrength);
  const moonlight = useSharedValue(moonStrength);
  const progress = useSharedValue(sun);
  const darkness = useSharedValue(night);
  useEffect(() => {
    const config = {
      duration: preview ? 620 : 950,
      easing: Easing.inOut(Easing.quad),
    };
    // Keep an invisible sun below the same horizon until the next dawn.
    if (sunStrength > 0) {
      progress.value =
        reduced || sunlight.value === 0 ? sun : withTiming(sun, config);
    }
    sunlight.value = reduced ? sunStrength : withTiming(sunStrength, config);
    moonlight.value = reduced ? moonStrength : withTiming(moonStrength, config);
    darkness.value = reduced ? night : withTiming(night, config);
  }, [
    progress,
    darkness,
    sunlight,
    moonlight,
    sun,
    night,
    preview,
    reduced,
    sunStrength,
    moonStrength,
  ]);
  const orbit = useAnimatedStyle(() => {
    const t = progress.value;
    // Leave space in the centre for the clock as the sun climbs.
    const x = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
    return {
      opacity: sunlight.value,
      transform: [
        { translateX: width * (0.065 + x * 0.87) },
        {
          translateY:
            -(Math.sin(Math.PI * t) ** 2) * Math.min(width * 0.85, 390),
        },
      ],
    };
  });
  const lunar = useAnimatedStyle(() => ({ opacity: moonlight.value }));
  const haze = useAnimatedStyle(() => ({ opacity: 1 - 0.86 * darkness.value }));
  const scene = useAnimatedStyle(() => {
    const lift = clockBottom
      ? landscapeOffset(
          scroll.value,
          frame.value,
          artworkHeight,
          clockBottom.value,
          reduced,
        )
      : 0;
    return {
      transform: [
        {
          translateY:
            (1 - silence.value) * lift +
            silence.value * (height * 0.79 - frame.value),
        },
      ],
    };
  });
  const expand = useAnimatedStyle(() => ({
    transform: [
      { scaleY: 1 + silence.value * (height / Math.max(1, frame.value) - 1) },
    ],
  }));
  const lighting = useAnimatedStyle(() => ({ opacity: darkness.value }));
  const leftCloud = useAnimatedStyle(() => ({
    transform: [{ translateX: 26 * Math.sin(clock.value * Math.PI * 4) }],
  }));
  const rightCloud = useAnimatedStyle(() => ({
    transform: [{ translateX: 32 * Math.cos(clock.value * Math.PI * 6) }],
  }));
  const birds = useAnimatedStyle(() => {
    const t = (clock.value * 3 + 0.04) % 1;
    if (t >= 0.28) return { opacity: 0 };
    return {
      opacity: 1,
      transform: [
        { translateX: t * 4.2 * (width + 70) - 70 },
        { translateY: -Math.sin(t * 11) * 8 + Math.sin(t * 170) * 1.1 },
      ],
    };
  });
  const shimmer = useAnimatedStyle(() => ({
    opacity: 0.42 + 0.22 * Math.sin(clock.value * 120 * Math.PI),
    transform: [{ translateX: Math.sin(clock.value * 68 * Math.PI) * 7 }],
  }));
  const leaves = useAnimatedStyle(() => ({
    transform: [{ translateX: 1.3 * Math.sin(clock.value * 44 * Math.PI) }],
  }));
  const glint = useAnimatedStyle(() => ({
    opacity:
      moonlight.value === 0
        ? 0
        : 0.66 + 0.3 * Math.cos(clock.value * 96 * Math.PI),
  }));
  const sparkle = useAnimatedStyle(() => ({
    opacity:
      moonlight.value === 0
        ? 0
        : 0.63 + 0.34 * Math.sin(clock.value * 74 * Math.PI),
  }));
  const lakeFade = useAnimatedStyle(() => ({
    opacity: Math.min(1, silence.value * 10),
  }));
  const lake = light?.lightText ? '#031D2B' : '#1D6868';
  return (
    <View
      onLayout={e => {
        frame.value = e.nativeEvent.layout.height;
      }}
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View style={[s.sky, expand]}>
        <View
          renderToHardwareTextureAndroid
          style={[StyleSheet.absoluteFill, { backgroundImage: sky(live) }]}
        />
        {preview && (
          <Animated.View
            key={preview}
            entering={reduced ? undefined : FadeIn.duration(510)}
            exiting={reduced ? undefined : FadeOut.duration(520)}
            style={[StyleSheet.absoluteFill, { backgroundImage: sky(light) }]}
          />
        )}
        <Animated.View style={[s.stars, lunar]}>
          <Animated.View
            style={[StyleSheet.absoluteFill, glint]}
            renderToHardwareTextureAndroid
          >
            <Stars offset={1} />
          </Animated.View>
          <Animated.View
            style={[StyleSheet.absoluteFill, sparkle]}
            renderToHardwareTextureAndroid
          >
            <Stars offset={2} />
          </Animated.View>
        </Animated.View>
        <Animated.View
          style={[s.cloud, s.west, haze, leftCloud]}
          renderToHardwareTextureAndroid
        >
          <Cloud />
        </Animated.View>
        <Animated.View
          style={[s.cloud, s.east, haze, rightCloud]}
          renderToHardwareTextureAndroid
        >
          <Cloud />
        </Animated.View>
      </Animated.View>
      <Animated.View style={[s.scene, { height: artworkHeight }, scene]}>
        <Animated.View style={[s.sun, orbit]} renderToHardwareTextureAndroid>
          <Sun />
        </Animated.View>
        <Animated.View style={[s.moon, lunar]} renderToHardwareTextureAndroid>
          <Sun moon />
        </Animated.View>
        {night < 0.6 && (
          <Animated.View
            style={[s.birds, !reduced && birds]}
            renderToHardwareTextureAndroid
          >
            <Birds />
          </Animated.View>
        )}
        <Image
          source={day}
          fadeDuration={0}
          resizeMode="stretch"
          style={s.art}
        />
        <Animated.Image
          source={lit}
          fadeDuration={0}
          resizeMode="stretch"
          style={[s.art, lighting]}
        />
        <Animated.View style={[s.trees, leaves]} shouldRasterizeIOS>
          <Image
            source={trees}
            fadeDuration={0}
            resizeMode="stretch"
            style={s.art}
          />
          <Animated.Image
            source={treesLit}
            fadeDuration={0}
            resizeMode="stretch"
            style={[s.art, lighting]}
          />
        </Animated.View>
        <Animated.View
          style={[s.water, shimmer]}
          renderToHardwareTextureAndroid
        >
          <Lights />
        </Animated.View>
        <Animated.View
          style={[
            s.lake,
            lakeFade,
            {
              height: height * 0.24 + 26,
              backgroundImage: `linear-gradient(to bottom, ${lake}00, ${lake} 11%, ${
                light?.lightText ? '#02101F' : '#073B41'
              })`,
            },
          ]}
        >
          <View style={s.waves}>
            <Animated.View style={[s.ripples, shimmer]}>
              <Lights />
              <Lights />
            </Animated.View>
          </View>
        </Animated.View>
      </Animated.View>
    </View>
  );
});
const s = StyleSheet.create({
  sky: { ...StyleSheet.absoluteFill, transformOrigin: 'top center' },
  scene: { position: 'absolute', width: '100%', bottom: 0 },
  art: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  trees: { position: 'absolute', left: -2, right: -2, top: 0, bottom: 0 },
  stars: { height: '72%' },
  cloud: { position: 'absolute', width: '43%', height: 57 },
  west: { left: '-12%', top: '22%' },
  east: { right: '-10%', top: '34%' },
  sun: {
    position: 'absolute',
    top: '32%',
    left: -45,
    width: 90,
    height: 90,
    marginTop: -45,
  },
  moon: {
    position: 'absolute',
    right: '4%',
    top: '-30%',
    width: 94,
    height: 94,
  },
  birds: { position: 'absolute', top: '14%', left: 0 },
  lake: {
    position: 'absolute',
    top: '100%',
    marginTop: -26,
    left: 0,
    right: 0,
  },
  waves: { flex: 1, opacity: 0.32 },
  ripples: { height: '43%' },
  water: {
    position: 'absolute',
    bottom: '1%',
    height: '19%',
    left: '10%',
    right: '10%',
  },
});

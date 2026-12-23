import { memo, useContext } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, {
  type SharedValue,
  useAnimatedStyle,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { HomeArrival } from '../../navigation/HomeArrival';
import { phase } from '../onboarding/journeyMotion';
import { WelcomeBrand } from '../onboarding/WelcomeBrand';

export const night = '#052629';
const frame = '0 0 400 500';
const sides = ['translate(0 0)', 'translate(400 0) scale(-1 1)'];

const Arch = memo(function ArchView() {
  return (
    <Svg width="100%" height="100%" viewBox={frame} preserveAspectRatio="none">
      <Defs>
        <LinearGradient id="frame" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#05212B" />
          <Stop offset="0.52" stopColor="#063635" />
          <Stop offset="1" stopColor={night} />
        </LinearGradient>
        <LinearGradient id="gold" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#F2D491" />
          <Stop offset="0.7" stopColor="#B08753" />
          <Stop offset="1" stopColor={night} />
        </LinearGradient>
      </Defs>
      {sides.map(side => (
        <G key={side} transform={side}>
          <Path d="M0 0H200V53C156 94 16 77 16 228V407H0Z" fill="url(#frame)" />
          <Path
            d="M200 45C153 86 9 73 9 228V378"
            stroke="#659783"
            opacity="0.42"
            fill="none"
          />
          <Path
            d="M200 53C156 94 16 77 16 228V384"
            stroke="url(#gold)"
            strokeWidth="2.2"
            fill="none"
          />
          <Path
            d="M200 60C157 101 22 81 22 228V367"
            stroke="url(#gold)"
            opacity="0.6"
            fill="none"
          />
          <G
            transform="translate(39 66) scale(0.82)"
            fill="none"
            stroke="#7B9B82"
            strokeWidth="1"
            opacity="0.33"
          >
            {Array.from({ length: 8 }, (_, i) => (
              <Path
                key={i}
                rotation={i * 45}
                d="M0 0L-10 -15L0 -31L10 -15ZM0 -31L12 -29L21 -21L23 -10L15 -10M-4 -26L0 -47L4 -26"
              />
            ))}
          </G>
          <Path
            d="M1 110L20 97L39 112L20 129ZM70 85L86 69L102 85L86 101ZM96 62L146 62L122 75Z"
            fill="none"
            stroke="#78AA91"
            opacity="0.28"
          />
          <Path
            d="M35 67L39 59L43 67L39 73ZM84 84L86 80L88 84L86 88Z"
            fill="#EAC582"
            opacity="0.6"
          />
          <Path fill="#073434" d="M0 225H30L26 234H0ZM0 237H25L20 250H0Z" />
          <Path
            d="M0 225H30M4 235H26M8 243H21"
            stroke="#C9AB72"
            strokeWidth="1.5"
          />
        </G>
      ))}
      <Path d="M200 43L206 53L200 63L194 53Z" fill="#D5A766" />
      <Path d="M200 48L203 53L200 58L197 53Z" fill="#FFF0C6" />
    </Svg>
  );
});

type Clock = SharedValue<number>;

function Lantern({ right, time }: { right: boolean; time: Clock }) {
  const swing = useAnimatedStyle(() => {
    const t = phase(time.value, 0, right ? 0.94 : 1);
    const angle = (right ? 5 : -5) * Math.cos(2.4 * Math.PI * t) * (1 - t) ** 2;
    return { transform: [{ rotate: angle + 'deg' }] };
  });
  const glowId = right ? 'east' : 'west';
  return (
    <Animated.View
      style={[styles.lamp, right ? styles.east : styles.west, swing]}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 100 224"
        preserveAspectRatio="xMidYMax meet"
      >
        <Defs>
          <RadialGradient id={glowId} cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="#FFE689" stopOpacity="0.98" />
            <Stop offset="0.45" stopColor="#FFAE4F" stopOpacity="0.27" />
            <Stop offset="1" stopColor="#FFD77B" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx="50" cy="172" r="50" fill={`url(#${glowId})`} />
        <Path d="M50 -240V145" stroke="#F6CB86" strokeWidth="1.35" />
        <Path
          d="M50 115L53 121L50 127L47 121ZM50 135L54 142L50 147L46 142Z"
          fill="#FFD687"
        />
        <Path
          d="M50 143Q48 150 38 154L35 160H65L62 154Q52 150 50 143ZM36 184L50 197L64 184Z"
          fill="#764423"
          stroke="#FFDB89"
          strokeWidth="1.3"
        />
        <Path d="M37 161H63L61 184H39Z" fill="#FFC760" />
        <Path d="M44 183V169L50 163L56 169V183Z" fill="#FFF4BB" />
        <Path
          d="M43 161L44 184M57 161L56 184"
          stroke="#965B29"
          strokeWidth="1.4"
        />
        <Path
          d="M34 160H66M36 184H64M42 154H58M45 193H55M50 197V202"
          stroke="#FFE69C"
          strokeWidth="2"
        />
        <Circle cx="50" cy="203" r="2" fill="#FDD15E" />
      </Svg>
    </Animated.View>
  );
}

function Reflection({ time }: { time: Clock }) {
  const shine = useAnimatedStyle(() => {
    const t = phase(time.value, 0.08, 0.88);
    return { opacity: t, transform: [{ scaleX: 0.65 + t * 0.35 }] };
  });
  return (
    <Animated.View style={[styles.ripples, shine]}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 405 400 55"
        preserveAspectRatio="none"
      >
        {Array.from({ length: 13 }, (_, i) => {
          const w = (14 - i) * (i % 2 ? 1.7 : 2.8);
          return (
            <Path
              key={i}
              stroke="#FFCE83"
              strokeWidth={i % 2 ? 1 : 1.8}
              strokeLinecap="round"
              opacity={0.82 - i * 0.06}
              d={`M${200 - w / 2 + 5 * Math.sin(2 * i)} ${409 + i * 4}h${w}`}
            />
          );
        })}
        {sides.map(side => (
          <Path
            key={side}
            transform={side}
            d="M122 412h16M142 413h7M131 418h11M151 420h7M135 426h5M167 411h9M170 416h8M158 424h5M173 433h4"
            stroke="#FFCA7D"
            strokeWidth="1.7"
            opacity="0.52"
            strokeLinecap="round"
          />
        ))}
      </Svg>
    </Animated.View>
  );
}

export const LoginNight = memo(function LoginNightView({
  time,
  height,
  compact,
  markY,
}: {
  time: Clock;
  height: number;
  compact: boolean;
  markY: number;
}) {
  const arrival = useContext(HomeArrival);
  const open = useAnimatedStyle(() => {
    const t = phase(arrival?.value ?? 0, 0, 0.54);
    return { transform: [{ scale: 1 + 0.22 * t }] };
  });
  const door = useAnimatedStyle(() => {
    const t = phase(time.value, 0, 0.75);
    return { transform: [{ scale: 1.075 - 0.075 * t }] };
  });
  const shore = useAnimatedStyle(() => {
    const t = phase(time.value, 0, 0.63);
    return { transform: [{ translateY: 12 * (1 - t) }] };
  });
  return (
    <View
      pointerEvents="none"
      style={[styles.scene, { height, maxWidth: height * 1.14 }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View style={[StyleSheet.absoluteFill, shore]}>
        {/* Static sky and masonry are rendered from login-dusk.svg at 3x.
            Only the moving foreground needs native vector nodes. */}
        <Image
          source={require('../../assets/images/login-dusk.png')}
          style={styles.dusk}
          fadeDuration={0}
          resizeMode="stretch"
        />
        <Reflection time={time} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, open]}>
        <Lantern time={time} right={false} />
        <Lantern time={time} right />
        <Animated.View style={[StyleSheet.absoluteFill, door]}>
          <Arch />
        </Animated.View>
      </Animated.View>
      <WelcomeBrand markY={markY} compact={compact} />
    </View>
  );
});

const styles = StyleSheet.create({
  ripples: { position: 'absolute', width: '100%', top: '81%', height: '11%' },
  dusk: { width: '100%', height: '100%' },
  scene: {
    width: '100%',
    alignSelf: 'center',
    overflow: 'hidden',
    backgroundColor: night,
  },
  lamp: {
    position: 'absolute',
    width: '26%',
    height: '47%',
    transformOrigin: '50% 0%',
  },
  west: { left: '4%', top: '3%' },
  east: { right: '4%', top: '-1%' },
});

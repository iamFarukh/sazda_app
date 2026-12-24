import { memo } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';

// Stable stone textures make individual beads easy to follow as they move.
const jade = require('../../../assets/images/tasbeeh-jade.png');
const pine = require('../../../assets/images/tasbeeh-pine.png');
const light = require('../../../assets/images/tasbeeh-light.png');
const stones = [jade, pine, light, jade, pine, jade, light, pine, light];
const slotCount = stones.length;

// A close-up of the cord. Leave slack either side of the bead at the
// fingertips, then pack the others closer as they recede along the curve.
// The two outer pieces are recycled only after they disappear.
export function beadPosition(index: number, travel: number, direction = 1) {
  'worklet';
  const delta = index - travel;
  let offset = delta - slotCount * Math.round(delta / slotCount);
  // The thumb closes the loose gap first. The leading bead then matches
  // the speed of the pack. Both endpoints have zero displacement.
  const pulled = -offset * direction;
  if (pulled > 0 && pulled < 1) {
    offset -= direction * 0.22 * (1 - pulled) * (1 - Math.exp(-9 * pulled));
  }
  const distance = Math.abs(offset);
  const arc =
    70 * Math.min(distance, 1) +
    49 * Math.max(0, Math.min(distance - 1, 1)) +
    44 * Math.max(0, distance - 2);
  const angle = (Math.sign(offset) * arc) / 204;
  return {
    x: Math.sin(angle) * 204,
    y: Math.cos(angle) * 204 + 70,
    angle,
    scale: 1 - 0.21 * Math.min(distance, 1) - 0.075 * Math.max(0, distance - 1),
    opacity: Math.min(1, Math.max(0, 4 - distance)),
  };
}

const Bead = memo(function JadePiece({
  index,
  travel,
  direction,
  unit,
}: {
  index: number;
  travel: SharedValue<number>;
  direction: SharedValue<number>;
  unit: number;
}) {
  const placement = useAnimatedStyle(() => {
    const pos = beadPosition(index, travel.value, direction.value);
    return {
      opacity: pos.opacity,
      transform: [
        { translateX: pos.x * unit },
        { translateY: pos.y * unit },
        { rotate: `${-pos.angle}rad` },
        { scale: pos.scale },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        s.bead,
        { width: unit * 76, height: unit * 76, top: -38 * unit },
        placement,
      ]}
    >
      <Image source={stones[index]} fadeDuration={0} style={s.image} />
    </Animated.View>
  );
});

export const TasbeehStrand = memo(function CurvedCord({
  size,
  travel,
  direction,
}: {
  size: number;
  travel: SharedValue<number>;
  direction: SharedValue<number>;
}) {
  return (
    <View
      style={[StyleSheet.absoluteFill, s.strand]}
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={size} height={size} viewBox="0 0 320 320">
        <Defs>
          <RadialGradient id="aura" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop stopColor="#A2FFD1" stopOpacity=".36" />
            <Stop offset="0.55" stopColor="#42D79B" stopOpacity=".13" />
            <Stop offset="1" stopColor="#4DDFA6" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id="silk" x1="0%" y1="0%" x2="100%" y2="0%">
            <Stop stopColor="#CA944E" stopOpacity="0" />
            <Stop offset="0.17" stopColor="#C88D47" />
            <Stop offset="0.5" stopColor="#FFDC8D" />
            <Stop offset="0.83" stopColor="#C88D47" />
            <Stop offset="1" stopColor="#CA944E" stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Circle cx={160} cy={274} r={46} fill="url(#aura)" />
        <Path
          d="M26 223.83 A204 204 0 0 0 294 223.83"
          fill="none"
          stroke="url(#silk)"
          strokeWidth={3.6}
        />
        <Path
          d="M26 223.83 A204 204 0 0 0 294 223.83"
          fill="none"
          stroke="#472915"
          strokeOpacity=".54"
          strokeWidth={3.6}
          strokeDasharray="1 2"
        />
      </Svg>
      {stones.map((_, index) => (
        <Bead
          index={index}
          key={index}
          travel={travel}
          direction={direction}
          unit={size / 320}
        />
      ))}
    </View>
  );
});

const s = StyleSheet.create({
  strand: { alignItems: 'center' },
  bead: { position: 'absolute' },
  image: { width: '100%', height: '100%' },
});

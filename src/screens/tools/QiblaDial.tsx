import { memo, useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  useReducedMotion,
  withTiming,
  type SharedValue,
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
import { Check, RotateCcw, RotateCw, Repeat2 } from 'lucide-react-native';
import { useQiblaDirection } from '../../hooks/useQiblaDirection';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import { sanctuary as sky } from '../home/homeTheme';
import type { Direction, Guidance } from '../../utils/qiblaGuidance';

const mint = '#87F3C1';
function ticks(step: number, length: number) {
  let d = '';
  for (let i = 0; i < 360; i += step) {
    const a = (i * Math.PI) / 180;
    const point = (r: number) =>
      [r * Math.sin(a), -r * Math.cos(a)].map(n => n.toFixed(2)).join(' ');
    d += 'M' + point(143) + 'L' + point(143 - length);
  }
  return d;
}
const fine = ticks(3, 5);
const bold = ticks(15, 11);
const rose = Array.from({ length: 16 }, (_, i) => i * 22.5);
const Center = memo(function CenterArt({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="-160 -160 320 320">
      <Defs>
        <RadialGradient id="qSea">
          <Stop stopColor="#287766" />
          <Stop offset="0.6" stopColor="#104345" />
          <Stop offset="1" stopColor="#092733" />
        </RadialGradient>
        <LinearGradient id="qGold" x1="0%" y1="0%" x2="80%" y2="100%">
          <Stop stopColor="#986A3C" />
          <Stop offset="0.3" stopColor="#FFE8B6" />
          <Stop offset="0.59" stopColor="#B87E3F" />
          <Stop offset="1" stopColor="#FFEAB1" />
        </LinearGradient>
      </Defs>
      <Circle r={149} fill="url(#qSea)" stroke="url(#qGold)" strokeWidth={2} />
      <Circle r={145} stroke="#62887F" fill="none" strokeWidth={0.6} />
      <Circle r={101} fill="none" stroke="#7EA598" strokeOpacity={0.36} />
      {rose.map((a, i) => (
        <G key={i} transform={`rotate(${a})`}>
          <Path
            d={i % 2 ? 'M-16 -52L0 -77L16 -52' : 'M-18 -54L0 -94L18 -54'}
            fill="#154E49"
            stroke="#78A890"
            strokeWidth={0.7}
          />
          <Path
            d={i % 2 ? 'M0 -52V-77L16 -52' : 'M0 -54V-94L18 -54'}
            fill="#337869"
          />
        </G>
      ))}
      <Circle r={58} fill="url(#qSea)" stroke="url(#qGold)" strokeWidth={1.6} />
      <Circle r={53} stroke="#F4D79B" strokeOpacity={0.45} fill="none" />
      <Path d="M-36 24L7 14L38 23L6 37Z" fill="#07242C" />
      <Path
        d="M-32 -21L5 -32L31 -21V22L5 33L-32 23Z"
        stroke="#F4D595"
        fill="#091725"
        strokeLinejoin="round"
      />
      <Path d="M-32 -21L5 -32L31 -21L5 -10Z" fill="#496168" />
      <Path d="M-32 -21L5 -10V33L-32 23Z" fill="#213445" />
      <Path
        d="M-32 -14L5 -3L31 -14V-8L5 3L-32 -8ZM-32 -5L5 6L31 -5V-3L5 8L-32 -3ZM-11 6L-1 9V27L-11 24Z"
        fill="url(#qGold)"
      />
      <Path d="M-9 9L-3 11V23L-9 21Z" fill="#90602D" />
      <Path
        d="M-25 3L-25 18M-20 4L-20 19M14 8V24M20 6V22M26 3V20"
        stroke="#F8D082"
        strokeOpacity={0.22}
        strokeWidth={1.2}
      />
    </Svg>
  );
});

const Dial = memo(function DialFace({
  angle,
  bearing,
  size,
  aligned,
  ready,
}: {
  angle: SharedValue<number>;
  bearing: number;
  size: number;
  aligned: boolean;
  ready: boolean;
}) {
  const rotation = useAnimatedStyle(() => ({
    transform: [{ rotate: `${-angle.value}deg` }],
  }));
  const counter = useAnimatedStyle(() => ({
    transform: [{ rotate: `${angle.value}deg` }],
  }));
  const pointer = useAnimatedStyle(() => ({
    transform: [{ rotate: `${bearing - angle.value}deg` }],
  }));
  const color = aligned ? mint : sky.accent;
  return (
    <View
      style={{ width: size, height: size }}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Center size={size} />
      <Animated.View style={[s.layer, rotation]}>
        <Svg width={size} height={size} viewBox="-160 -160 320 320">
          <Path d={fine} stroke="#79A9A1" strokeWidth={1.1} />
          <Path d={bold} stroke="#F3CD91" strokeWidth={1.8} />
        </Svg>
        {ready &&
          ['N', 'E', 'S', 'W'].map((label, i) => (
            <Animated.View
              key={label}
              style={[
                s.letter,
                {
                  left: size * [0.5, 0.862, 0.5, 0.138][i] - 16,
                  top: size * [0.138, 0.5, 0.862, 0.5][i] - 16,
                },
                counter,
              ]}
            >
              <Text
                allowFontScaling={false}
                style={[s.cardinal, i === 0 && s.north]}
              >
                {label}
              </Text>
            </Animated.View>
          ))}
      </Animated.View>
      {ready && (
        <Animated.View style={[s.layer, pointer]}>
          <Svg width={size} height={size} viewBox="-160 -160 320 320">
            <Path
              d="M-6 -58L-6 -79L-16 -74L0 -105L16 -74L6 -79L6 -58Z"
              fill={color}
              stroke="#0A3036"
              strokeWidth={1.3}
            />
            <Path
              d="M0 -104L15 -75L5 -80L5 -59H0Z"
              fill={aligned ? '#24BA8A' : '#C28745'}
            />
            <Path d="M0 -150L8 -139L0 -128L-8 -139Z" fill={color} />
          </Svg>
        </Animated.View>
      )}
      <Svg
        style={s.layer}
        width={size}
        height={size}
        viewBox="-160 -160 320 320"
      >
        <Path
          d="M-14 -153Q0 -155 14 -153"
          stroke={color}
          strokeWidth={3}
          fill="none"
          strokeLinecap="round"
        />
        <Path
          d="M-14 -153L-13 -145M14 -153L13 -145"
          fill="none"
          stroke={color}
          strokeWidth={3}
          strokeLinecap="round"
        />
        {aligned && (
          <Circle r={151} fill="none" stroke={mint} strokeWidth={3} />
        )}
      </Svg>
      <AlignmentHalo aligned={aligned} />
    </View>
  );
});

export function AlignmentHalo({ aligned }: { aligned: boolean }) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(1);
  useEffect(() => {
    if (!aligned || reduceMotion) {
      progress.value = 1;
      return;
    }
    progress.value = 0;
    progress.value = withTiming(1, { duration: 820 });
  }, [aligned, progress, reduceMotion]);
  const ring = useAnimatedStyle(() => ({
    opacity: (1 - progress.value) * 0.85,
    transform: [{ scale: 0.78 + progress.value * 0.29 }],
  }));
  const inner = useAnimatedStyle(() => ({
    opacity: Math.sin(Math.PI * progress.value) * 0.55,
    transform: [{ scale: 0.36 + progress.value * 0.5 }],
  }));
  return (
    <>
      <Animated.View style={[s.halo, ring]} />
      <Animated.View style={[s.halo, inner]} />
    </>
  );
}

const guidance: Record<Guidance, string> = {
  starting: 'Finding north…',
  unavailable: 'Compass unavailable',
  flat: 'Hold your phone flat',
  calibrate: 'Calibrate compass',
  aligned: 'Facing Qibla',
  hold: 'Hold steady',
  left: 'Turn left',
  right: 'Turn right',
  around: 'Turn around',
};

export function DirectionGuide({
  direction,
  camera = false,
}: {
  direction: Direction;
  camera?: boolean;
}) {
  const { status, degrees, magnetic } = direction;
  const aligned = status === 'aligned';
  const turn = status === 'left' || status === 'right';
  const Icon =
    status === 'around' ? Repeat2 : status === 'left' ? RotateCcw : RotateCw;
  const hint =
    status === 'unavailable'
      ? 'Use the Qibla bearing with a map.'
      : status === 'calibrate'
      ? 'Move away from metal and trace a figure eight.'
      : status === 'flat'
      ? camera
        ? 'Point the rear camera at the horizon.'
        : 'Keep the screen facing up.'
      : status === 'around'
      ? 'Qibla is behind you. Turn either way.'
      : aligned
      ? camera
        ? 'Your camera is pointing towards Makkah.'
        : 'The top of your phone points towards Makkah.'
      : status === 'hold'
      ? 'Checking your direction…'
      : camera
      ? 'Turn until the marker is in the centre.'
      : 'Hold flat and line up the diamond at the top.';
  const reduced = useReducedMotion();
  const check = useSharedValue(0);
  useEffect(() => {
    check.value = aligned
      ? reduced
        ? 1
        : withTiming(1, { duration: 260 })
      : 0;
  }, [aligned, check, reduced]);
  const reveal = useAnimatedStyle(() => ({
    transform: [
      {
        scale:
          0.55 + check.value * 0.45 + 0.16 * Math.sin(Math.PI * check.value),
      },
    ],
    opacity: check.value,
  }));
  return (
    <View style={s.guide}>
      <View style={s.instruction}>
        {aligned ? (
          <Animated.View style={[s.badge, reveal]}>
            <Check size={19} color="#07372D" strokeWidth={3} />
          </Animated.View>
        ) : (
          (turn || status === 'around') && (
            <Icon size={23} color={sky.accent} strokeWidth={2.5} />
          )
        )}
        <Text
          accessibilityLiveRegion={aligned ? 'polite' : 'none'}
          style={[s.direction, { color: aligned ? mint : sky.ink }]}
        >
          {camera && status === 'flat' ? 'Hold upright' : guidance[status]}
          {turn ? ' ' + degrees + '°' : ''}
        </Text>
      </View>
      <Text style={s.hint}>
        {hint}
        {magnetic ? ' Magnetic north only.' : ''}
      </Text>
    </View>
  );
}

export function QiblaDial({
  lat,
  lon,
  bearing,
  size,
}: {
  lat: number;
  lon: number;
  bearing: number;
  size: number;
}) {
  const { angle, direction } = useQiblaDirection(lat, lon, bearing);
  const { status } = direction;
  return (
    <View style={s.wrapper}>
      <Dial
        size={size}
        bearing={bearing}
        angle={angle}
        aligned={status === 'aligned'}
        ready={hasHeading(status)}
      />
      <DirectionGuide direction={direction} />
    </View>
  );
}

export function hasHeading(status: Guidance) {
  return (
    status === 'aligned' ||
    status === 'hold' ||
    status === 'left' ||
    status === 'right' ||
    status === 'around'
  );
}
const s = StyleSheet.create({
  wrapper: { alignItems: 'center' },
  layer: { ...StyleSheet.absoluteFill },
  halo: {
    ...StyleSheet.absoluteFill,
    borderRadius: 500,
    borderColor: mint,
    borderWidth: 2,
  },
  letter: {
    position: 'absolute',
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardinal: {
    ...getFontConfig(fontFamilies.headline, '700'),
    fontSize: 16,
    color: sky.ink,
  },
  north: { color: sky.accent },
  badge: {
    backgroundColor: mint,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guide: {
    paddingHorizontal: 4,
    paddingTop: 9,
    paddingBottom: 10,
    gap: 5,
    alignItems: 'center',
  },
  instruction: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  direction: {
    ...getFontConfig(fontFamilies.headline, '800'),
    fontSize: 24,
    textAlign: 'center',
    flexShrink: 1,
    fontVariant: ['tabular-nums'],
  },
  hint: {
    minHeight: 42,
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 14,
    lineHeight: 21,
    color: sky.muted,
    textAlign: 'center',
  },
});

import { memo } from 'react';
import Animated, {
  useAnimatedProps,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// The unlit part of the disc for a point in the lunar cycle (0 new, 0.5 full),
// as seen from the northern hemisphere. Its terminator is half an ellipse.
export function shadowPath(cycle: number, c: number, r: number) {
  'worklet';
  const f = cycle - Math.floor(cycle);
  const k = Math.cos(2 * Math.PI * f);
  const rx = Math.max(0.01, r * Math.abs(k));
  const top = `${c} ${c - r}`;
  const bottom = `${c} ${c + r}`;
  return f < 0.5
    ? `M${top}A${r} ${r} 0 0 0 ${bottom}A${rx} ${r} 0 0 ${k > 0 ? 0 : 1} ${top}Z`
    : `M${top}A${r} ${r} 0 0 1 ${bottom}A${rx} ${r} 0 0 ${k > 0 ? 1 : 0} ${top}Z`;
}

const maria = [
  [-0.3, -0.28, 0.26, 0.2, 0.2],
  [0.1, -0.38, 0.18, 0.13, 0.16],
  [-0.08, -0.02, 0.3, 0.2, 0.15],
  [0.34, 0.08, 0.16, 0.24, 0.18],
  [-0.4, 0.26, 0.15, 0.12, 0.12],
  [0.08, 0.44, 0.1, 0.1, 0.22],
  [0.44, -0.3, 0.07, 0.07, 0.18],
];

export const LunarMoon = memo(function Moon({
  size,
  cycle,
}: {
  size: number;
  cycle: SharedValue<number>;
}) {
  // The glow needs room around the disc.
  const c = size / 2;
  const r = size * 0.3;
  const shadow = useAnimatedProps(() => ({ d: shadowPath(cycle.value, c, r) }));
  const glow = useAnimatedProps(() => ({
    opacity: 0.18 + 0.82 * ((1 - Math.cos(2 * Math.PI * cycle.value)) / 2),
  }));
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id="moonGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0.5" stopColor="#FFE3A8" stopOpacity="0.34" />
          <Stop offset="0.72" stopColor="#FFE3A8" stopOpacity="0.1" />
          <Stop offset="1" stopColor="#FFE3A8" stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="moonFace" cx="42%" cy="38%" r="70%">
          <Stop offset="0" stopColor="#FFFBEF" />
          <Stop offset="0.65" stopColor="#F3E5C4" />
          <Stop offset="1" stopColor="#D9C59B" />
        </RadialGradient>
      </Defs>
      <AnimatedCircle
        cx={c}
        cy={c}
        r={size / 2}
        fill="url(#moonGlow)"
        animatedProps={glow}
      />
      <Circle cx={c} cy={c} r={r} fill="url(#moonFace)" />
      {maria.map(([x, y, w, h, opacity]) => (
        <Ellipse
          key={`${x}${y}`}
          cx={c + x * r}
          cy={c + y * r}
          rx={w * r}
          ry={h * r}
          fill="#B9A276"
          opacity={opacity}
        />
      ))}
      <AnimatedPath fill="#0B2A31" opacity={0.9} animatedProps={shadow} />
      <Circle
        cx={c}
        cy={c}
        r={r}
        fill="none"
        stroke="#FFF4D6"
        strokeOpacity={0.14}
      />
    </Svg>
  );
});

import { StyleSheet } from 'react-native';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { phase } from './journeyMotion';

const Curve = Animated.createAnimatedComponent(Path);

// Matching cubic control points, from the crown down the right side to the base.
// Each contour occupies the same viewBox as its detailed illustration.
const contours = [
  [
    45, 208, 78, 258, 82, 246, 129, 246, 136, 245, 145, 244, 151, 244, 180, 242,
    204, 242, 220, 220, 220, 200, 220, 180, 220,
  ],
  [
    86, 222, 20, 274, 20, 305, 20, 309, 47, 312, 70, 315, 108, 319, 117, 322,
    125, 326, 135, 275, 133, 212, 150, 180, 172,
  ],
  [
    25, 240, 25, 288, 73, 288, 133, 288, 153, 283, 171, 274, 187, 264, 204, 251,
    217, 234, 227, 218, 236, 200, 241, 180, 241,
  ],
];

function contourAt(p: number) {
  'worklet';
  const i = Math.max(0, Math.min(contours.length - 2, Math.floor(p)));
  const t = phase(p - i, 0.12, 0.88);
  const a = contours[i];
  const b = contours[i + 1];
  const v = (k: number) => Math.round((a[k] + t * (b[k] - a[k])) * 10) / 10;
  let d = 'M180 ' + v(0);
  for (let k = 1; k < a.length; k += 6) {
    d += `C${v(k)} ${v(k + 1)} ${v(k + 2)} ${v(k + 3)} ${v(k + 4)} ${v(k + 5)}`;
  }
  // Trace the other half in reverse order, swapping the two control points.
  for (let k = a.length - 6; k > 0; k -= 6) {
    const endX = k === 1 ? 180 : 360 - v(k - 2);
    d += `C${360 - v(k + 2)} ${v(k + 3)} ${360 - v(k)} ${v(k + 1)} ${endX} ${v(
      k - 1,
    )}`;
  }
  return d + 'Z';
}

export function JourneyContours({
  progress,
}: {
  progress: SharedValue<number>;
}) {
  const path = useAnimatedProps(() => ({ d: contourAt(progress.value) }));
  const envelope = useAnimatedStyle(() => {
    // The compass and tasbeeh share their own circular outline.
    const d =
      progress.value >= 2
        ? 0
        : Math.abs(progress.value - Math.round(progress.value));
    return { opacity: phase(d, 0.06, 0.42) };
  });
  const rosette = useAnimatedStyle(() => ({
    transform: [{ rotate: progress.value * 90 + 'deg' }],
  }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, envelope]}>
      <Svg width="100%" height="100%" viewBox="0 0 360 255">
        <Defs>
          <LinearGradient id="silk" x1="0" x2="1" y1="0" y2="1">
            <Stop offset="0" stopColor="#79B398" />
            <Stop offset="0.34" stopColor="#20685E" />
            <Stop offset="1" stopColor="#042D36" />
          </LinearGradient>
        </Defs>
        <Curve
          animatedProps={path}
          fill="url(#silk)"
          stroke="#FFD684"
          strokeWidth="3"
        />
      </Svg>
      <Animated.View
        renderToHardwareTextureAndroid
        style={[StyleSheet.absoluteFill, rosette]}
      >
        <Svg width="100%" height="100%" viewBox="0 0 360 255">
          <G
            transform="translate(180 127.5)"
            stroke="#FFE1A1"
            strokeWidth="1.4"
            fill="none"
          >
            {Array.from({ length: 8 }, (_, i) => (
              <Path
                key={i}
                rotation={i * 45}
                d="M0 -7L-14 -22L0 -42L14 -22ZM0 -32L13 -32L23 -23"
              />
            ))}
            <Path
              d="M0 -14L4 -4L14 0L4 4L0 14L-4 4L-14 0L-4 -4Z"
              fill="#FFE6AE"
            />
          </G>
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

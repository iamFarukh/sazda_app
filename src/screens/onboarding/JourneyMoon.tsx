import { memo } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { stars } from '../../components/atoms/sazdaMarkPaths';
import { illuminatedPath, moonPosition, phase } from './journeyMotion';
import { markSize } from './WelcomeBrand';

const Disc = Animated.createAnimatedComponent(Path);
type Props = {
  progress: SharedValue<number>;
  exit: SharedValue<number>;
  reveal: boolean;
  width: number;
  skyY: number;
  artScale: number;
  beadY: number;
  landY: number;
};

export const JourneyMoon = memo(function JourneyMoonView({
  progress,
  exit,
  reveal,
  width,
  skyY,
  artScale,
  beadY,
  landY,
}: Props) {
  const reduced = useReducedMotion();
  const disc = useAnimatedProps(() => ({ d: illuminatedPath(progress.value) }));
  const travel = useAnimatedStyle(() => {
    const p = progress.value;
    const pos = moonPosition(p, width, skyY, beadY);
    const arrival = phase(p, 2, 3);
    const size = 1.08 + (Math.min(1.28, artScale * 1.36) - 1.08) * arrival;
    const lift = reveal ? phase(exit.value, 0.1, 0.57) : 0;
    const bloom = reveal
      ? 0.35 * Math.sin(Math.PI * phase(exit.value, 0, 0.58))
      : 0;
    return {
      opacity: 1 - phase(exit.value, reveal ? 0.8 : 0, 1),
      transform: [
        { translateX: pos.x },
        { translateY: pos.y + (landY - pos.y) * lift },
        { scale: size + (1 - size) * lift + bloom },
      ],
    };
  });
  const halo = useAnimatedStyle(() => ({
    opacity: 1 - phase(progress.value, 2.02, 2.76),
  }));
  const starlight = useAnimatedStyle(() => {
    const t = phase(progress.value, 2.54, 2.98);
    return {
      opacity: t,
      transform: reduced ? [] : [{ scale: 0.72 + 0.28 * t }],
    };
  });
  const rays = useAnimatedStyle(() => {
    const t = phase(exit.value, 0.02, 0.63);
    return {
      opacity: 0.8 * Math.sin(Math.PI * t),
      transform: [{ scale: 0.82 + 0.43 * t }, { rotate: t * 18 - 12 + 'deg' }],
    };
  });
  return (
    <Animated.View
      pointerEvents="none"
      style={[s.orb, travel]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View style={[s.halo, halo]}>
        <Svg width={104} height={104}>
          <Circle r="50" cx="52" cy="52" fill="#FFE8A9" opacity="0.08" />
          <Circle r="40" cx="52" cy="52" fill="#FFE8A9" opacity="0.14" />
        </Svg>
      </Animated.View>
      {reveal && (
        <Animated.View style={[s.rays, rays]}>
          <Svg width={144} height={144} viewBox="-72 -72 144 144">
            {Array.from({ length: 12 }, (_, i) => (
              <Path
                key={i}
                rotation={30 * i}
                d="M0 -38L10 -47L0 -62L-10 -47ZM0 -38L10 -47L24 -41L19 -33Z"
                fill="none"
                stroke="#FFE3A1"
                strokeWidth="0.8"
              />
            ))}
          </Svg>
        </Animated.View>
      )}
      <Svg width={markSize} height={markSize} viewBox="0 0 100 100">
        <Disc animatedProps={disc} fill="#FFE2A2" />
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, starlight]}>
        <Svg width={markSize} height={markSize} viewBox="0 0 100 100">
          <Path d={stars} fill="#FFF6D6" />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
});

const s = StyleSheet.create({
  orb: {
    position: 'absolute',
    left: -markSize / 2,
    top: -markSize / 2,
    width: markSize,
    height: markSize,
  },
  rays: {
    position: 'absolute',
    top: (markSize - 144) / 2,
    left: (markSize - 144) / 2,
  },
  halo: {
    position: 'absolute',
    top: (markSize - 104) / 2,
    left: (markSize - 104) / 2,
  },
});

import type { PressableProps, StyleProp, ViewStyle } from 'react-native';
import { Pressable } from 'react-native';
import { motion } from '../../theme/motion';
import Animated, {
  useAnimatedStyle,
  Easing,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

const Surface = Animated.createAnimatedComponent(Pressable);
type Props = Omit<
  PressableProps,
  'style' | 'onPressIn' | 'onPressOut' | 'children'
> & {
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
  pressedScale?: number;
};

// The touch target keeps its layout size. Press-out also fires on scroll cancellation.
export function MotionPressable({
  style,
  pressedScale = 0.976,
  children,
  ...props
}: Props) {
  const reduced = useReducedMotion();
  const down = useSharedValue(0);
  const feedback = useAnimatedStyle(() => ({
    opacity: 1 - down.value * (reduced ? 0.24 : 0.1),
    transform: [{ scale: reduced ? 1 : 1 - down.value * (1 - pressedScale) }],
  }));
  return (
    <Surface
      accessibilityRole="button"
      {...props}
      onPressIn={() => {
        down.value = reduced
          ? 1
          : withTiming(1, {
              duration: motion.press,
              easing: Easing.bezier(...motion.soft),
            });
      }}
      onPressOut={() => {
        down.value = reduced ? 0 : withSpring(0, motion.settle);
      }}
      style={[style, feedback]}
    >
      {children}
    </Surface>
  );
}

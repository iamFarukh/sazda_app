import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  type SharedValue,
} from 'react-native-reanimated';
import { motion } from '../../theme/motion';
import { getFontConfig, fontFamilies } from '../../theme/typography';
import { sanctuary as ink } from '../../screens/home/homeTheme';
import { phase } from '../../screens/onboarding/journeyMotion';
import { MotionPressable } from '../atoms/MotionPressable';

export function TabTitle({
  name,
  scroll,
  toTop,
}: {
  name: string;
  scroll: SharedValue<number>;
  toTop: () => void;
}) {
  const reduced = useReducedMotion();
  const title = useAnimatedStyle(() => {
    if (reduced) return {};
    const t = phase(scroll.value, 0, 175);
    return { transform: [{ scale: 1 - 0.17 * t }] };
  });

  return (
    <MotionPressable
      accessibilityLabel={`${name}, back to top`}
      onPress={toTop}
    >
      <Animated.Text style={[hero.title, title]} maxFontSizeMultiplier={1.3}>
        {name}
      </Animated.Text>
    </MotionPressable>
  );
}

export function tabArtWidth(width: number, narrow: boolean) {
  return Math.min(212, Math.round(width * (narrow ? 0.44 : 0.49)));
}

// Size to the available column before Android can split a name mid-word.
export function tabNameSize(
  label: string,
  width: number,
  fontScale: number,
  artWidth: number,
  narrow: boolean,
) {
  const room = Math.min(width, 660) - 22 - artWidth;
  return Math.min(
    narrow ? 30 : 36,
    Math.floor(
      room / (Math.max(label.length, 1) * 0.56 * Math.min(fontScale, 1.3)),
    ),
  );
}
export function tabSceneSize(artWidth: number) {
  return {
    minHeight: Math.max(220, (artWidth * 254) / 208 + 16),
    paddingRight: artWidth + 2,
  };
}

export function HeroCopy({
  scroll,
  children,
}: {
  scroll: SharedValue<number>;
  children: ReactNode;
}) {
  const reduced = useReducedMotion();
  const fade = useAnimatedStyle(() => ({
    opacity: reduced ? 1 : 1 - phase(scroll.value, 46, 180),
    pointerEvents:
      !reduced && scroll.value > 145 ? ('none' as const) : ('auto' as const),
    transform: [
      {
        translateY: reduced
          ? 0
          : Math.max(0, Math.min(16, scroll.value * 0.11)),
      },
    ],
  }));

  return (
    <Animated.View style={fade}>
      <Animated.View
        entering={
          reduced
            ? undefined
            : FadeInDown.duration(380)
                .withInitialValues({ transform: [{ translateY: 6 }] })
                .easing(Easing.bezier(...motion.soft))
        }
      >
        {children}
      </Animated.View>
    </Animated.View>
  );
}
const sky = '#082432';
export const hero = StyleSheet.create({
  top: { backgroundColor: sky },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    maxWidth: 660,
    alignSelf: 'center',
    width: '100%',
    paddingHorizontal: 20,
    minHeight: 60,
  },
  title: {
    ...getFontConfig(fontFamilies.headline, '800'),
    fontSize: 34,
    color: ink.ink,
    includeFontPadding: false,
    transformOrigin: 'left center',
    minHeight: 44,
  },

  sky: {
    backgroundColor: ink.paper,
    backgroundImage:
      'linear-gradient(to bottom, #082432, #0A343A 52%, #052629 84%)',
  },
  scene: {
    maxWidth: 660,
    width: '100%',
    alignSelf: 'center',
    paddingLeft: 20,
    justifyContent: 'center',
    paddingTop: 18,
    paddingBottom: 29,
    overflow: 'hidden',
  },
  eyebrow: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    marginBottom: 8,
  },
  kicker: {
    ...getFontConfig(fontFamilies.body, '600'),
    fontSize: 14,
    color: ink.accent,
  },
  name: {
    ...getFontConfig(fontFamilies.headline, '800'),
    fontSize: 36,
    includeFontPadding: false,
    color: ink.ink,
    letterSpacing: -0.6,
    lineHeight: 44,
  },
  narrow: { fontSize: 30, lineHeight: 38 },
  verse: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 13,
    lineHeight: 20,
    color: '#D2E4DC',
    marginTop: 3,
  },
  action: {
    marginTop: 20,
    minHeight: 46,
    alignSelf: 'flex-start',
    borderRadius: 25,
    backgroundColor: ink.accent,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  actionText: {
    ...getFontConfig(fontFamilies.body, '700'),
    fontSize: 14,
    includeFontPadding: false,
    flexShrink: 1,
    color: ink.paper,
  },
  seam: { backgroundColor: ink.paper, marginTop: -1 },
  paper: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
  },
});

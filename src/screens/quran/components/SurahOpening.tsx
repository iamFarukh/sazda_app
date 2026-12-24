import { useAfterFirstFrame } from '../../../hooks/useAfterFirstFrame';
import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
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
import { fontFamilies, getFontConfig } from '../../../theme/typography';
import type { QuranApiSurah } from '../../../services/quranApi';
import { sanctuary } from '../../home/homeTheme';
import { phase } from '../../onboarding/journeyMotion';
import { arabicTitle } from '../quranLibrary';

export const readerSky = '#082432';
const sides = ['translate(0 0)', 'translate(400 0) scale(-1 1)'];
const star = 'M0 -4Q0 -1 3 0Q0 1 0 4Q0 1 -3 0Q0 -1 0 -4Z';

// One static illustration. The entire layer follows the scroll, never the
// individual paths. Nothing continues animating while a person reads.
const Arch = memo(function ArchView() {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 400 178"
      preserveAspectRatio="none"
    >
      <Defs>
        <LinearGradient id="dusk" x1="0" y1="0" x2="0" y2="1">
          <Stop stopColor={readerSky} />
          <Stop offset="0.66" stopColor="#124446" />
          <Stop offset="1" stopColor="#32625B" />
        </LinearGradient>
        <LinearGradient id="brass" x1="0" y1="0" x2="0" y2="1">
          <Stop stopColor="#EAC789" />
          <Stop offset="0.8" stopColor="#A48D5B" />
          <Stop offset="1" stopColor="#194847" />
        </LinearGradient>
        <RadialGradient id="lamp" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop stopColor="#FFDB86" stopOpacity="0.93" />
          <Stop offset="0.43" stopColor="#FFB544" stopOpacity="0.23" />
          <Stop offset="1" stopColor="#FFC465" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Path d="M0 0H400V178H0Z" fill="url(#dusk)" />
      {sides.map(side => (
        <G key={side} transform={side}>
          <Path d="M200 0V13C160 40 24 11 24 132V178H0V0Z" fill={readerSky} />
          <Path
            d="M200 6C156 32 17 6 17 132V178M200 20C158 47 31 16 31 132V178"
            fill="none"
            stroke="#87AD90"
            strokeOpacity="0.38"
            strokeWidth="0.8"
          />
          <Path
            d="M200 13C160 40 24 11 24 132V178"
            fill="none"
            stroke="url(#brass)"
            strokeWidth="1.25"
          />
          <G
            transform="translate(18 38)"
            fill="none"
            stroke="#518478"
            strokeWidth="0.8"
            opacity="0.54"
          >
            {Array.from({ length: 8 }, (_, i) => (
              <Path
                key={i}
                rotation={i * 45}
                d="M0 0L-8 -14L0 -24L8 -14ZM0 -24L10 -24L17 -17M-4 -21L0 -35L4 -21"
              />
            ))}
          </G>
          <Path d="M0 119H11L19 127H0ZM0 130H16L12 164H0Z" fill="#0B353B" />
          <Path d="M0 119H11L19 127H0M0 132H14" stroke="#BFA66E" fill="none" />
          <Path d="M14 38L18 31L22 38L18 45Z" fill="#EAC582" />
          <G fill="#FFE0A0">
            <Path d={star} transform="translate(98 89)" />
            <Path d={star} transform="translate(137 49) scale(.72)" />
            <Path d={star} transform="translate(72 131) scale(.65)" />
            <Circle cx="80" cy="63" r="1" />
            <Circle cx="110" cy="117" r="0.9" />
            <Circle cx="113" cy="62" r="0.72" />
            <Circle cx="44" cy="122" r="1.1" />
          </G>
          <G transform="translate(59 99)">
            <Path d="M0 -46V-14" stroke="#C09A61" strokeWidth="1" />
            <Path
              d="M0 -36L2 -32L0 -28L-2 -32ZM0 -26L3 -21L0 -16L-3 -21Z"
              fill="#F6C572"
            />
            <Circle r="35" fill="url(#lamp)" />
            <Path
              d="M-10 -8Q-9 -12 0 -17Q9 -12 10 -8ZM-9 9L0 16L9 9Z"
              fill="#93612A"
              stroke="#F6CC79"
            />
            <Path d="M-9 -7H9L7 8H-7Z" fill="#FFBB4E" />
            <Path d="M-4 8V-2L0 -6L4 -2V8Z" fill="#FFF7C5" />
            <Path d="M-5 -7L-4 8M5 -7L4 8" stroke="#9D652C" />
            <Path
              d="M-11 -8H11M-10 9H10M0 15V20"
              stroke="#FFDF90"
              strokeWidth="1.7"
            />
            <Circle cy="20" r="1.4" fill="#FFE594" />
          </G>
        </G>
      ))}
      <Path d="M200 4L206 13L200 22L194 13Z" fill="#CE9E57" />
      <Path d="M200 9L203 13L200 17L197 13Z" fill="#FFF2C3" />
    </Svg>
  );
});

type Props = {
  surah: QuranApiSurah;
  scroll: SharedValue<number>;
  paper: string;
};
export const SurahOpening = memo(function SurahOpeningView({
  surah,
  scroll,
  paper,
}: Props) {
  const ready = useAfterFirstFrame();
  const reduced = useReducedMotion();
  const fade = useAnimatedStyle(() =>
    reduced
      ? {}
      : {
          opacity: 1 - phase(scroll.value, 22, 122),
          transform: [{ translateY: scroll.value * 0.12 }],
        },
  );
  const name = arabicTitle(surah.name);
  return (
    <View style={s.opening}>
      <View
        pointerEvents="none"
        accessible={false}
        style={StyleSheet.absoluteFill}
        renderToHardwareTextureAndroid
        shouldRasterizeIOS
      >
        {ready && <Arch />}
      </View>
      <Animated.View style={[s.inscription, fade]}>
        <Text
          accessibilityRole="header"
          style={s.title}
          maxFontSizeMultiplier={1.2}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {name || surah.englishName}
        </Text>
        {!!surah.englishNameTranslation && (
          <Text
            style={s.meaning}
            maxFontSizeMultiplier={1.3}
            numberOfLines={2}
            adjustsFontSizeToFit
          >
            {surah.englishNameTranslation}
          </Text>
        )}
      </Animated.View>
      <View style={[s.seam, { backgroundColor: paper }]} />
    </View>
  );
});
const s = StyleSheet.create({
  opening: { backgroundColor: readerSky, height: 178, overflow: 'hidden' },
  inscription: {
    paddingHorizontal: '21%',
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 21,
    gap: 4,
  },
  title: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    fontSize: 38,
    color: sanctuary.accent,
    textAlign: 'center',
    includeFontPadding: false,
    lineHeight: 65,
  },
  meaning: {
    ...getFontConfig(fontFamilies.body, '600'),
    fontSize: 15,
    textAlign: 'center',
    color: sanctuary.ink,
  },
  seam: { height: 26, borderTopLeftRadius: 32, borderTopRightRadius: 32 },
});

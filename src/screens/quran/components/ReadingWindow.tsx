import { memo, useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { motion } from '../../../theme/motion';
import { phase } from '../../onboarding/journeyMotion';

const arch = 'M32 218V98C32 58 69 51 104 14C139 51 176 58 176 98V218Z';
const star = 'M0 -4Q0 -1 3 0Q0 1 0 4Q0 1 -3 0Q0 -1 0 -4Z';
const frame = 'M20 221V97C20 50 68 38 104 1C140 38 188 50 188 97V221';
const sides = ['translate(0 0)', 'translate(208 0) scale(-1 1)'];

// The courtyard and the rehal have independent depth. Keep their paths static
// while the two native view layers move with the page.
const Courtyard = memo(function CourtyardView() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 208 254">
      <Defs>
        <ClipPath id="lightwell">
          <Path d={arch} />
        </ClipPath>
        <LinearGradient id="evening" x1="0" y1="0" x2="0" y2="1">
          <Stop stopColor="#08233D" />
          <Stop offset="0.31" stopColor="#20546A" />
          <Stop offset="0.52" stopColor="#91A5A1" />
          <Stop offset="0.64" stopColor="#FFC180" />
          <Stop offset="0.85" stopColor="#306D69" />
          <Stop offset="1" stopColor="#052629" />
        </LinearGradient>
        <LinearGradient id="brass" x1="0" y1="0" x2="0" y2="1">
          <Stop stopColor="#FCE1A3" />
          <Stop offset="0.4" stopColor="#D0AA67" />
          <Stop offset="1" stopColor="#103639" />
        </LinearGradient>
        <RadialGradient id="lunar" cx="0.5" cy="0.5" rx="0.5" ry="0.5">
          <Stop stopColor="#FFE5AA" stopOpacity="0.65" />
          <Stop offset="1" stopColor="#FFE5AA" stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id="archFade" x1="0" y1="0" x2="0" y2="1">
          <Stop stopColor="#052629" stopOpacity="0" />
          <Stop offset="1" stopColor="#052629" />
        </LinearGradient>
      </Defs>
      <Path
        d={frame}
        fill="#0D393E"
        stroke="#B59C6A"
        strokeOpacity="0.48"
        strokeWidth="0.9"
      />
      <Path
        d="M26 217V98C26 54 66 47 104 7C142 47 182 54 182 98V217"
        stroke="url(#brass)"
        fill="none"
        strokeOpacity="0.72"
        strokeWidth="1.4"
        strokeDasharray="1 3.6"
      />
      <G clipPath="url(#lightwell)">
        <Path d={arch} fill="url(#evening)" />
        <Circle cx="106" cy="74" r="40" fill="url(#lunar)" />
        <Path
          d="M110 60A14 14 0 1 0 119 77A12 12 0 0 1 110 60"
          fill="#FFE8AA"
        />
        {[
          [64, 86, 1],
          [130, 51, 0.68],
          [146, 78, 0.8],
          [92, 45, 0.6],
          [75, 64, 0.45],
          [119, 100, 0.65],
          [46, 98, 0.6],
          [158, 92, 0.45],
          [83, 93, 0.4],
          [98, 102, 0.35],
        ].map(([x, y, k]) => (
          <Path
            key={x}
            d={star}
            transform={`translate(${x} ${y}) scale(${k})`}
            fill="#FFF0B9"
          />
        ))}
        <Path
          fill="#FFE1AB"
          opacity="0.27"
          d="M25 109Q58 102 80 109ZM102 115Q153 108 178 111V115ZM62 122Q100 117 119 122Z"
        />
        <Path
          fill="#566D69"
          d="M28 114Q59 119 92 143L114 140Q150 121 182 121V188H28Z"
        />
        <Path
          fill="#245159"
          d="M27 122L52 130L83 144H120L150 132L184 123V192H27Z"
        />
        <Path
          fill="#113F45"
          d="M28 143H65V130H82V146H106V136H128V122H155V137H183V181H28Z"
        />
        <Path
          fill="#15494C"
          d="M119 128C117 111 136 113 140 98C145 112 165 112 162 128ZM59 132Q57 125 71 119Q82 124 82 132Z"
        />
        <Path
          d="M140 100V92M120 127H161M60 132H82"
          stroke="#E8B468"
          strokeWidth="1.1"
        />
        <Circle cx="140" cy="93" r="1.65" fill="#FFDB94" />
        <Path
          d="M48 151L50 101L46 95H59L55 101L57 151ZM48 94Q46 88 52 82Q59 88 57 94ZM155 144L157 107L154 103H164L161 107L163 144Z"
          fill="#10373D"
        />
        <Path
          d="M52 87V75M47 95H58M49 105H56M50 110V115M159 103V93M155 103H164M159 110V114"
          stroke="#FFD685"
          strokeWidth="1.2"
        />
        <Path d="M38 147H168V173H38Z" fill="#0A363B" />
        {[67, 75, 83, 92, 101, 118, 127, 136, 145, 154].map(x => (
          <Path
            key={x}
            d="M-1 4V0Q0 -3 1 0V4Z"
            fill="#FFD38B"
            transform={`translate(${x} ${x > 120 ? 134 : 143})`}
          />
        ))}
      </G>
      <Path d={arch} stroke="url(#brass)" strokeWidth="1.4" fill="none" />
      {sides.map(t => (
        <G key={t} transform={t}>
          <Path d="M17 112H36L31 120H22Z M22 121H31V215H22Z" fill="#175050" />
          <Path
            d="M16 112H37M20 118H33M21 122H32M30 123V203"
            stroke="url(#brass)"
            strokeWidth="1.35"
          />
          <Path d="M23 123V206" stroke="#062328" strokeWidth="2" />
          <Path
            d="M12 82C12 63 27 50 48 36"
            stroke="#D5AC73"
            opacity="0.26"
            fill="none"
            strokeWidth="0.7"
          />
          <Path d={star} fill="#C9AD76" transform="translate(12 90)" />
        </G>
      ))}
      <Path d="M17 149H191V222H17Z" fill="url(#archFade)" />
    </Svg>
  );
});

const Rehal = memo(function RehalView() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 208 254">
      <Defs>
        <LinearGradient id="wood" x1="0" y1="0" x2="0.2" y2="1">
          <Stop stopColor="#FFE0A2" />
          <Stop offset="0.42" stopColor="#BD7644" />
          <Stop offset="0.7" stopColor="#613A27" />
          <Stop offset="1" stopColor="#D09B5F" />
        </LinearGradient>
        <LinearGradient id="paper" x1="0" y1="0.2" x2="1" y2="0.4">
          <Stop stopColor="#F7C975" />
          <Stop offset="0.18" stopColor="#FFF3BF" />
          <Stop offset="0.6" stopColor="#FFFAE1" />
          <Stop offset="0.87" stopColor="#FFE3A7" />
          <Stop offset="1" stopColor="#B8753B" />
        </LinearGradient>
        <RadialGradient id="candle" cx="0.5" cy="0.5" rx="0.5" ry="0.5">
          <Stop stopColor="#FFD380" stopOpacity="0.7" />
          <Stop offset="1" stopColor="#FFC264" stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Ellipse
        cx="104"
        cy="233"
        rx="91"
        ry="14"
        fill="#021E23"
        opacity="0.74"
      />
      <Ellipse
        cx="104"
        cy="217"
        rx="96"
        ry="28"
        fill="url(#candle)"
        opacity="0.28"
      />
      <Ellipse
        cx="104"
        cy="160"
        rx="95"
        ry="64"
        fill="url(#candle)"
        opacity="0.66"
      />
      {sides.map(t => (
        <G key={t} transform={t}>
          <Path
            d="M49 177L154 224L153 234L138 231Q133 218 119 225L46 186Z"
            fill="#512C23"
          />
          <Path
            d="M46 174L154 224L153 231L138 227Q134 215 119 221L44 182Z"
            fill="url(#wood)"
            stroke="#DFAC67"
            strokeWidth="0.9"
          />
          <Path
            d="M55 181L105 205M116 210L150 226"
            stroke="#FFD38D"
            strokeWidth="1"
          />
          <Path
            d="M24 165L102 184L106 195L88 191L20 175Z"
            fill="#092F32"
            stroke="#DEA659"
            strokeWidth="2"
          />
          <Path d="M26 162L104 179V192Q66 179 25 173Z" fill="#CD8C45" />
          <Path
            d="M25 168Q66 173 103 189M25 165Q66 170 103 186"
            fill="none"
            stroke="#FFE4A2"
            strokeWidth="1"
          />
          <Path
            d="M23 164L37 128Q84 132 104 153V187Q70 167 23 164Z"
            fill="url(#paper)"
            stroke="#F3C27D"
            strokeWidth="1.2"
          />
          <Path
            d="M31 161L42 133Q79 137 99 154V180Q70 164 31 161Z"
            fill="none"
            stroke="#C08B55"
            strokeWidth="1"
          />
          <Path
            d="M35 159L44 136Q77 140 96 155V175Q70 162 35 159Z"
            fill="none"
            stroke="#CA9859"
            strokeWidth="0.55"
          />
          <Path
            d="M50 142Q71 145 90 157M47 145Q69 148 90 160M45 149Q67 152 90 164M44 152Q66 155 90 167M49 156Q65 159 83 167"
            fill="none"
            stroke="#985E32"
            strokeWidth="0.96"
            strokeDasharray="3.4 1.1 5 1 3.3 1.3"
            opacity="0.69"
          />
          <Path
            d="M25 164L38 129Q82 133 104 153"
            fill="none"
            stroke="#FFF0BE"
            strokeWidth="1.4"
          />
        </G>
      ))}
      <Path
        d="M114 180Q111 194 118 210L123 202L129 206Q122 190 122 177Z"
        fill="#007364"
        stroke="#FFD886"
        strokeWidth="0.8"
      />
      <Circle
        cx="104"
        cy="204"
        r="4"
        fill="#783F28"
        stroke="#F1BA78"
        strokeWidth="1"
      />
      <Circle cx="104" cy="204" r="1.8" fill="#FFD88F" />
    </Svg>
  );
});

export const ReadingWindow = memo(function ReadingWindowView({
  scroll,
  width,
}: {
  scroll: SharedValue<number>;
  width: number;
}) {
  const reduced = useReducedMotion();
  const reveal = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    reveal.value = reduced
      ? 1
      : withTiming(1, {
          duration: 860,
          easing: Easing.bezier(...motion.entrance),
        });
  }, [reduced, reveal]);
  const view = useAnimatedStyle(() =>
    reduced
      ? {}
      : {
          opacity:
            (0.4 + 0.6 * reveal.value) * (1 - phase(scroll.value, 50, 192)),
          transform: [
            {
              translateY:
                (1 - reveal.value) * 10 +
                Math.max(-16, Math.min(44, scroll.value * 0.22)),
            },
          ],
        },
  );
  const pages = useAnimatedStyle(() =>
    reduced
      ? {}
      : {
          opacity: 1 - phase(scroll.value, 84, 230),
          transform: [
            {
              translateY:
                (1 - reveal.value) * 20 +
                Math.max(-9, Math.min(12, scroll.value * 0.05)),
            },
            { scale: 0.94 + 0.06 * reveal.value },
          ],
        },
  );
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.scene, { width }]}
    >
      <Animated.View
        renderToHardwareTextureAndroid
        shouldRasterizeIOS
        style={[StyleSheet.absoluteFill, view]}
      >
        <Courtyard />
      </Animated.View>
      <Animated.View
        renderToHardwareTextureAndroid
        shouldRasterizeIOS
        style={[StyleSheet.absoluteFill, pages]}
      >
        <Rehal />
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  scene: { position: 'absolute', right: 2, aspectRatio: 208 / 254, bottom: 9 },
});

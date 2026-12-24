import { memo, useCallback } from 'react';
import { StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { TabWindow } from '../../components/organisms/TabWindow';

// The bead strand rests on the ledge beneath the lantern.
const strand = Array.from({ length: 33 }, (_, i) => {
  const angle = 0.63 + ((i + 1) * Math.PI) / 17;
  return { x: 93 + 75 * Math.cos(angle), y: 209 + 23 * Math.sin(angle) };
});
const highlights = strand
  .map(({ x, y }) => `M${x - 2.7} ${y - 1.6}q.8 -1.6 2.8 -1.5`)
  .join(' ');
const ornaments = Array.from(
  { length: 9 },
  (_, i) => `M${73 + i * 7.6} 146l2.5 -3 2.5 3 -2.5 3Z`,
).join(' ');
const Lantern = memo(function LanternPainting() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 208 254" accessible={false}>
      <Defs>
        <LinearGradient id="gold" x1="0" y1="0" x2="1" y2="0">
          <Stop stopColor="#8A502D" />
          <Stop offset="0.16" stopColor="#F8BF70" />
          <Stop offset="0.32" stopColor="#FFEDB3" />
          <Stop offset="0.56" stopColor="#BC7231" />
          <Stop offset="0.85" stopColor="#F5C16F" />
          <Stop offset="1" stopColor="#713C22" />
        </LinearGradient>
        <RadialGradient id="fire" cx=".5" cy=".56" rx=".56" ry=".64">
          <Stop stopColor="#FFFFFF" />
          <Stop offset="0.36" stopColor="#FFF3BD" />
          <Stop offset="0.78" stopColor="#FFB447" />
          <Stop offset="1" stopColor="#D9782A" />
        </RadialGradient>
        <RadialGradient id="glow" cx=".5" cy=".5" rx=".5" ry=".5">
          <Stop stopColor="#FFCA6F" />
          <Stop offset="1" stopColor="#FFAD46" stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="jade" cx=".35" cy=".27" rx=".73" ry=".73">
          <Stop stopColor="#B9FFDD" />
          <Stop offset="0.32" stopColor="#4FC9A1" />
          <Stop offset="0.68" stopColor="#0A846E" />
          <Stop offset="1" stopColor="#064740" />
        </RadialGradient>
      </Defs>
      <Ellipse cx="104" cy="221" rx="101" ry="29" fill="#021E23" opacity=".8" />
      <Ellipse
        cx="104"
        cy="207"
        rx="88"
        ry="26"
        fill="url(#glow)"
        opacity=".45"
      />
      <Ellipse
        cx="104"
        cy="166"
        rx="103"
        ry="87"
        fill="url(#glow)"
        opacity=".65"
      />
      <Ellipse
        cx="93"
        cy="209"
        rx="75"
        ry="23"
        fill="none"
        stroke="#D6A253"
        strokeWidth="2"
      />
      {strand.map(({ x, y }, i) => (
        <Circle
          key={i}
          cx={x}
          cy={y}
          r={y < 195 ? 4.4 : 6.7}
          stroke="#103C39"
          strokeWidth=".7"
          fill={i === 10 || i === 21 ? 'url(#gold)' : 'url(#jade)'}
        />
      ))}
      <Path
        d={highlights}
        stroke="#FFFBE2"
        strokeWidth="1.35"
        strokeLinecap="round"
        fill="none"
      />
      <Circle
        cx="104"
        cy="102"
        r="7"
        fill="none"
        stroke="url(#gold)"
        strokeWidth="2.6"
      />
      <Path
        d="M70 141Q71 129 91 122Q102 118 104 109Q107 119 118 122Q137 129 138 141Z"
        fill="#103E40"
        stroke="#E2A459"
        strokeWidth="1.7"
      />
      <Path
        d="M85 141Q84 133 97 122L104 113L111 122Q124 133 123 141 M104 113V141"
        stroke="#FCD38A"
        strokeWidth="1.4"
        fill="none"
      />
      <Path
        d="M99 111H109M95 119H113"
        stroke="url(#gold)"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <Path
        d="M68 145H140L135 202H73Z"
        fill="#563525"
        stroke="#F8C36D"
        strokeWidth="2"
      />
      <Path d="M72 151H82L85 196H76ZM126 151H136L132 196H123Z" fill="#F79336" />
      <Path
        d="M85 164Q85 156 104 149Q123 156 123 164L120 197H88Z"
        fill="url(#fire)"
        stroke="#FFF1AA"
        strokeWidth="1.5"
      />
      <Path
        d="M83 148L86 199M125 148L122 199"
        stroke="url(#gold)"
        strokeWidth="3"
      />
      <Path
        d="M65 140H143V151H65ZM70 198H138L144 210H64Z"
        fill="url(#gold)"
        stroke="#F5C781"
        strokeWidth="1"
      />
      <Path d={ornaments} fill="#723B20" />
      <Path d="M66 206H142M69 143H139" stroke="#884727" strokeWidth=".9" />
      <Path
        d="M152 223L158 218Q164 219 167 225L173 226L171 233L165 229Q158 232 152 223Z M174 226Q184 225 201 237L191 249Q173 242 172 233Z"
        fill="url(#gold)"
      />
      <Path d="M175 232L193 244M176 230L197 240" stroke="#A06129" fill="none" />
    </Svg>
  );
});

// A short glint on arrival, with no continuous clock running on an idle tab.
function Light({ scroll }: { scroll: SharedValue<number> }) {
  const reduced = useReducedMotion();
  const progress = useSharedValue(1);
  useFocusEffect(
    useCallback(() => {
      if (reduced) return;
      progress.value = 0;
      progress.value = withTiming(1, { duration: 1950, easing: Easing.linear });
      return () => {
        cancelAnimation(progress);
        progress.value = 1;
      };
    }, [progress, reduced]),
  );
  const style = useAnimatedStyle(() => {
    if (reduced || progress.value === 1 || scroll.value > 44)
      return { opacity: 0 };
    const pulse =
      Math.sin(Math.PI * progress.value) * (1 - Math.max(0, scroll.value) / 44);
    return {
      opacity: pulse * pulse,
      transform: [{ scale: 0.78 + pulse * 0.22 }],
    };
  });
  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, style]}
      pointerEvents="none"
    >
      <Svg width="100%" height="100%" viewBox="0 0 208 254">
        <Defs>
          <RadialGradient id="goldlight" cx=".5" cy=".5" rx=".5" ry=".5">
            <Stop stopColor="#FFFED1" />
            <Stop offset="1" stopColor="#FFD35D" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle cx="104" cy="172" r="57" fill="url(#goldlight)" opacity=".64" />
        <Path
          fill="#FFF7CE"
          d="M42 150Q43 159 49 160Q43 161 42 170Q41 161 35 160Q41 159 42 150M153 111Q154 119 160 120Q154 121 153 129Q152 121 146 120Q152 119 153 111"
        />
      </Svg>
    </Animated.View>
  );
}

export const TasbeehArt = memo(function TasbeehWindow({
  width,
  scroll,
}: {
  width: number;
  scroll: SharedValue<number>;
}) {
  return (
    <TabWindow width={width} scroll={scroll} accent={<Light scroll={scroll} />}>
      <Lantern />
    </TabWindow>
  );
});

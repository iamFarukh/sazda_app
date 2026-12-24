import { memo } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { TabWindow } from '../../../components/organisms/TabWindow';
const sides = ['translate(0 0)', 'translate(208 0) scale(-1 1)'];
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
  width,
  scroll,
}: {
  width: number;
  scroll: SharedValue<number>;
}) {
  return (
    <TabWindow width={width} scroll={scroll}>
      <Rehal />
    </TabWindow>
  );
});

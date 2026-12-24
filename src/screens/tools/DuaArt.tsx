import { memo } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import Svg, {
  Defs,
  G,
  Path,
  Ellipse,
  LinearGradient,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { TabWindow } from '../../components/organisms/TabWindow';

// An illuminated book and its ribbon on the sill of the Tools window.
export const DuaArt = memo(function DuaWindow({
  width,
  scroll,
}: {
  width: number;
  scroll: SharedValue<number>;
}) {
  return (
    <TabWindow width={width} scroll={scroll}>
      <Svg viewBox="0 0 208 254" width="100%" height="100%">
        <Defs>
          <LinearGradient id="leaf" x1="0" y1="0" x2="1" y2=".25">
            <Stop stopColor="#E3AF5B" />
            <Stop offset=".15" stopColor="#FFF1B7" />
            <Stop offset=".53" stopColor="#FFF9DA" />
            <Stop offset=".91" stopColor="#FFE5A3" />
            <Stop offset="1" stopColor="#BD8041" />
          </LinearGradient>
          <LinearGradient id="edge" x1="0" y1="0" x2="0" y2="1">
            <Stop stopColor="#FFFFCB" />
            <Stop offset="1" stopColor="#BF7A36" />
          </LinearGradient>
          <RadialGradient id="halo" cx=".5" cy=".5" rx=".5" ry=".5">
            <Stop stopColor="#FFD081" stopOpacity=".69" />
            <Stop offset="1" stopColor="#FFBB46" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Ellipse
          cx="104"
          cy="222"
          rx="98"
          ry="21"
          fill="#031D20"
          opacity=".8"
        />
        <Ellipse cx="104" cy="169" rx="96" ry="80" fill="url(#halo)" />
        {[false, true].map(right => (
          <G
            key={String(right)}
            transform={
              right ? 'translate(208 0) scale(-1 1)' : 'translate(0 0)'
            }
          >
            <Path
              d="M7 202Q49 181 104 213V230Q47 207 8 211Z"
              stroke="#E6AD56"
              strokeWidth="2.4"
              fill="#086053"
            />
            <Path
              d="M10 203Q54 186 104 219V226Q47 204 10 207Z"
              fill="url(#edge)"
            />
            <Path
              d="M104 221Q60 200 12 205L35 156Q77 138 104 172Z"
              stroke="#A37538"
              strokeWidth="1.4"
              fill="url(#leaf)"
            />
            <Path
              d="M104 221Q62 194 16 202L40 151Q82 136 104 172Z"
              stroke="#DEAE67"
              fill="url(#leaf)"
            />
            <Path
              d="M104 221Q71 190 22 197L46 147Q83 134 104 172Z"
              fill="url(#leaf)"
            />
            <Path
              d="M99 211Q70 189 31 192L49 151Q80 142 99 172Z"
              fill="none"
              stroke="#CA9243"
              strokeWidth="1.5"
            />
            <Path
              d="M54 157Q77 152 93 174M51 164Q73 158 93 181M47 171Q72 166 93 188M44 179Q71 174 93 195M41 186Q69 181 93 202"
              stroke="#A16731"
              strokeWidth="1.5"
              strokeLinecap="round"
              fill="none"
              opacity=".8"
            />
            <Path
              d="M62 115Q63 122 69 123Q63 124 62 132Q61 124 55 123Q61 122 62 115Z"
              fill="#FFE5A2"
            />
          </G>
        ))}
        <Path
          d="M125 174L136 168Q142 210 158 230L148 227L144 238Q129 211 125 174Z"
          fill="#008567"
          stroke="#074D45"
          strokeWidth="1.4"
        />
        <Path
          d="M131 172Q136 205 147 224"
          fill="none"
          stroke="#8DE5AA"
          strokeWidth="1.5"
        />
      </Svg>
    </TabWindow>
  );
});

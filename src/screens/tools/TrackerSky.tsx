import { memo } from 'react';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';

// Small static illustration. No clock, frame updates or animated SVG paths.
export const TrackerSky = memo(function Mosque({ width }: { width: number }) {
  return (
    <Svg width={width} height={126} viewBox="0 0 170 132">
      <Defs>
        <RadialGradient id="light">
          <Stop stopColor="#FFD995" stopOpacity={0.45} />
          <Stop offset={1} stopColor="#FFD995" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="dome" x1="0%" y1="0%" x2="90%" y2="40%">
          <Stop stopColor="#B7D4A4" />
          <Stop offset={0.42} stopColor="#489786" />
          <Stop offset={1} stopColor="#125356" />
        </LinearGradient>
        <LinearGradient id="haze" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop stopColor="#113B42" />
          <Stop offset="1" stopColor="#082432" />
        </LinearGradient>
      </Defs>
      <Circle cx={85} cy={64} r={60} fill="#19494C" opacity={0.45} />
      <Path
        d="M21 81A65 65 0 1 1 149 81"
        stroke="#C2A977"
        strokeOpacity={0.55}
        strokeDasharray="1 4"
        fill="none"
      />
      <Circle cx={68} cy={35} r={35} fill="url(#light)" />
      <Path
        d="M71 21A14 14 0 1 0 82 41A13 13 0 0 1 71 21M41 44l1 4 3 1-3 1-1 4-1-4-3-1 3-1ZM106 17l1 4 3 1-3 1-1 4-1-4-3-1 3-1ZM121 59l1 3 2 1-2 1-1 3-1-3-2-1 2-1ZM86 27l2 2-2 2-2-2Z"
        fill="#FFE4A7"
      />
      <Path
        d="M8 111V91H20Q16 83 32 73Q48 83 44 91H55V82H111V97H122Q120 84 137 77Q152 85 150 97H165V111Z"
        fill="#275858"
      />
      <Path
        d="M38 111V76L35 71H38V63L41 55L44 63V71H47L44 76V111ZM130 108V59L127 54H130V45L133 33L136 45V54H139L136 59V108Z"
        fill="url(#dome)"
        stroke="#C7BA86"
        strokeWidth={0.8}
      />
      <Path
        d="M58 96C49 70 77 69 88 49C99 69 127 70 118 96Z"
        fill="url(#dome)"
        stroke="#E3CA91"
      />
      <Path
        d="M67 96Q61 80 88 50Q75 84 80 96M99 96Q104 80 88 50Q114 80 110 96"
        stroke="#BED099"
        opacity={0.55}
        fill="none"
      />
      <Path
        d="M88 49V37M56 96H120M54 99H122M127 54H139M35 71H47"
        stroke="#FFD083"
        strokeWidth={1.6}
      />
      <Circle cx={88} cy={44} r={2.4} fill="#FFD083" />
      <Path
        d="M4 125V111H35V105H54V100H122V106H144V113H166V132H4Z"
        fill="url(#haze)"
      />
      <Path
        d="M60 114V107Q63 101 66 107V114ZM71 114V107Q74 101 77 107V114ZM99 114V107Q102 101 105 107V114ZM110 114V107Q113 101 116 107V114ZM83 118V108Q88 99 93 108V118Z"
        fill="#FFE2A3"
      />
    </Svg>
  );
});

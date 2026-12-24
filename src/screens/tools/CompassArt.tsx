import { memo } from 'react';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

// A north-up reference, not a second live heading sensor.
function ticks(step: number, length: number) {
  const parts: string[] = [];
  for (let n = 0; n < 360; n += step) {
    const a = (n * Math.PI) / 180;
    const point = (r: number) =>
      [Math.sin(a) * r, -Math.cos(a) * r].map(v => v.toFixed(2)).join(' ');
    parts.push('M' + point(85) + 'L' + point(85 - length));
  }
  return parts.join('');
}
const minor = ticks(5, 3);
const major = ticks(15, 7);
const glint = 'M0 -5Q.5 -.6 4 0Q.5 .6 0 5Q-.5 .6 -4 0Q-.5 -.6 0 -5';
export const CompassArt = memo(function CompassIllustration({
  bearing,
  size,
}: {
  bearing: number | null;
  size: number;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="-110 -110 220 220"
      accessible={false}
    >
      <Defs>
        <RadialGradient id="dial">
          <Stop stopColor="#297065" />
          <Stop offset=".73" stopColor="#103D40" />
          <Stop offset="1" stopColor="#061E2B" />
        </RadialGradient>
        <LinearGradient id="rim" x1="0" x2=".85" y1="0" y2="1">
          <Stop stopColor="#9D784A" />
          <Stop offset=".26" stopColor="#FFE5AB" />
          <Stop offset=".58" stopColor="#C18945" />
          <Stop offset=".85" stopColor="#FFE7AC" />
          <Stop offset="1" stopColor="#A97036" />
        </LinearGradient>
      </Defs>
      <Circle r={100} stroke="#91CCAE" strokeOpacity={0.28} fill="none" />
      <Circle r={92} fill="url(#dial)" stroke="url(#rim)" strokeWidth={4} />
      <Circle r={88} stroke="#AC8B5C" strokeWidth={0.7} fill="none" />
      <Path d={minor} stroke="#8FBEB0" strokeWidth={1} />
      <Path d={major} stroke="#F7D293" strokeWidth={1.5} />
      <Circle r={56} stroke="#89B5A6" fill="none" strokeOpacity={0.4} />
      {['N', 'E', 'S', 'W'].map((label, i) => (
        <SvgText
          key={label}
          x={[0, 68, 0, -68][i]}
          y={[-62, 5, 73, 5][i]}
          fontSize={14}
          fontWeight="bold"
          fill="#FFE2A9"
          textAnchor="middle"
        >
          {label}
        </SvgText>
      ))}
      {Array.from({ length: 8 }, (_, i) => (
        <G key={i} rotation={45 * i}>
          <Path d="M-15 -30L0 -54V-31Z" fill="#438070" />
          <Path d="M15 -30L0 -54V-31Z" fill="#20564E" />
          <Path
            d="M-15 -30L0 -54L15 -30"
            fill="none"
            stroke="#B7C897"
            strokeWidth={0.65}
          />
        </G>
      ))}
      <Circle r={34} fill="#0B3335" stroke="url(#rim)" strokeWidth={1.4} />
      <Path
        d="M-21 -15L4 -22L21 -14V17L4 24L-21 17Z"
        fill="#091823"
        stroke="#F3CB85"
        strokeWidth={1}
      />
      <Path d="M-21 -15L4 -22L21 -14L4 -7Z" fill="#446065" />
      <Path d="M-21 -15L4 -7V24L-21 17Z" fill="#233641" />
      <Path
        d="M-21 -10L4 -2L21 -9V-5L4 2L-21 -6ZM-21 -4L4 4L21 -3V-2L4 5L-21 -3ZM-7 4L0 6V19L-7 17Z"
        fill="url(#rim)"
      />
      <Path d="M-5 6L-2 7V14L-5 13Z" fill="#A7743A" />
      {bearing !== null && (
        <G rotation={bearing}>
          <Path
            d="M-10 -95L0 -69L10 -95L0 -90Z"
            fill="#FFDB8E"
            stroke="#09232B"
            strokeWidth={1.3}
          />
          <Path d="M0 -69L10 -95L0 -90Z" fill="#CE8845" />
          <Circle cy={-100} r={3.4} fill="#FFDE9A" />
        </G>
      )}
      {[
        [77, -82],
        [-86, -67],
        [78, 72],
        [-68, 84],
      ].map(([x, y], i) => (
        <Path
          key={i}
          d={glint}
          transform={`translate(${x} ${y})`}
          fill="#FFE2A9"
        />
      ))}
    </Svg>
  );
});

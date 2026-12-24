import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { sanctuary as sky } from '../../../screens/home/homeTheme';

// The two lights frame the name. Keep the middle clear even on a small phone.
export const TasbeehGeometricBackground = memo(function Lanterns() {
  return (
    <View
      style={s.backdrop}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 400 246"
        preserveAspectRatio="xMidYMin meet"
      >
        <Defs>
          <RadialGradient id="light" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop stopColor="#FFDC87" stopOpacity=".28" />
            <Stop offset="0.45" stopColor="#FEC368" stopOpacity=".095" />
            <Stop offset="1" stopColor="#FBB449" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id="glass" x1="0%" y1="0%" x2="100%" y2="25%">
            <Stop stopColor="#E28E3D" />
            <Stop offset="0.5" stopColor="#FFF8C6" />
            <Stop offset="1" stopColor="#F1A43E" />
          </LinearGradient>
        </Defs>
        {[false, true].map(flip => (
          <G
            key={String(flip)}
            transform={flip ? 'translate(400 0) scale(-1 1)' : undefined}
            opacity={0.78}
          >
            <Path
              d="M61 26Q62 31 66 32Q62 33 61 38Q60 33 56 32Q60 31 61 26"
              fill={sky.accent}
              opacity=".8"
            />
            <Path d="M33 0V49" stroke="#E7BF75" strokeWidth="1.2" />
            <Path d="M33 24L36 29L33 34L30 29Z" fill="#DBAF60" />
            <Circle cx="33" cy="74" r="60" fill="url(#light)" />
            <Path
              d="M19 63Q19 58 28 54L33 47L38 54Q46 58 47 63ZM22 87H44L38 94H28Z"
              fill="#A97638"
              stroke={sky.accent}
              strokeWidth="1.5"
            />
            <Path d="M19 65H47L44 86H22Z" fill="url(#glass)" stroke="#FFE8A8" />
            <Path
              d="M24 65L27 86M42 65L39 86"
              stroke="#825829"
              strokeWidth="2.6"
            />
            <Path
              d="M17 64H49M20 87H46M33 94V99"
              stroke={sky.accent}
              strokeWidth="2"
              strokeLinecap="round"
            />
            <Circle cx="33" cy="100" r="2.3" fill={sky.accent} />
          </G>
        ))}
      </Svg>
    </View>
  );
});
const s = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    width: '100%',
    maxWidth: 460,
    height: 285,
    alignSelf: 'center',
  },
});

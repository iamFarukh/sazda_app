import Svg, { Path } from 'react-native-svg';

import { crescent, stars } from './sazdaMarkPaths';

// Match the centred 100pt launch artwork on both platforms.
export function SazdaMark({ size = 100 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessible={false}>
      <Path fill="#FFE2A2" d={crescent} />
      <Path fill="#FFF6D6" d={stars} />
    </Svg>
  );
}

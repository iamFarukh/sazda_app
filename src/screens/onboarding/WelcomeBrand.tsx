import { StyleSheet, Text, View } from 'react-native';
import { SazdaMark } from '../../components/atoms/SazdaMark';
import { fontFamilies, getFontConfig } from '../../theme/typography';

export const markSize = 70;

export function WelcomeBrand({
  markY,
  compact = false,
}: {
  markY: number;
  compact?: boolean;
}) {
  return (
    <View
      style={[styles.brand, { top: markY - markSize / 2 }]}
      pointerEvents="none"
    >
      <SazdaMark size={markSize} />
      <Text
        style={[styles.name, compact && styles.compactName]}
        maxFontSizeMultiplier={1.2}
      >
        Sazda
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  brand: { position: 'absolute', alignItems: 'center', alignSelf: 'center' },
  compactName: { fontSize: 34, letterSpacing: -1.3 },
  name: {
    ...getFontConfig(fontFamilies.headline, '800'),
    fontSize: 46,
    letterSpacing: -2,
    color: '#FFFAE9',
  },
});

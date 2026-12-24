import { MotionPressable } from '../../atoms/MotionPressable';
import { StyleSheet, Text } from 'react-native';
import { ChevronDown, MapPin, SlidersHorizontal } from 'lucide-react-native';
import { fontFamilies, getFontConfig } from '../../../theme/typography';

export function HomeLocationBar({
  cityLabel,
  ink = '#FFFFFF',
  onPress,
}: {
  cityLabel: string;
  ink?: string;
  onPress: () => void;
}) {
  const Icon = cityLabel === 'Settings' ? SlidersHorizontal : MapPin;
  return (
    <MotionPressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${cityLabel}. Open location and prayer settings`}
      style={s.wrap}
    >
      <Icon size={16} color={ink} />
      <Text
        style={[s.city, { color: ink }]}
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}
      >
        {cityLabel.includes('°') ? cityLabel : cityLabel.split(',')[0]}
      </Text>
      <ChevronDown size={14} color={ink} />
    </MotionPressable>
  );
}
const s = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    gap: 4,
    minHeight: 44,
    alignItems: 'center',
    paddingHorizontal: 2,
    maxWidth: '100%',
  },
  city: {
    ...getFontConfig(fontFamilies.body, '600'),
    fontSize: 14,
    letterSpacing: -0.35,
    flexShrink: 1,
    color: '#FFFFFF',
    includeFontPadding: false,
  },
});

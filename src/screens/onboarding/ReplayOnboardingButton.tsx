import { RotateCcw } from 'lucide-react-native';
import { StyleSheet, Text } from 'react-native';
import { MotionPressable } from '../../components/atoms/MotionPressable';
import { useAppStore } from '../../store/appStore';
import { fontFamilies, getFontConfig } from '../../theme/typography';

export function ReplayOnboardingButton({
  color,
  disabled = false,
}: {
  color: string;
  disabled?: boolean;
}) {
  const replay = useAppStore(s => s.replayOnboarding);
  return (
    <MotionPressable
      accessibilityLabel="Replay onboarding"
      accessibilityHint="Plays the opening animation and feature tour"
      disabled={disabled}
      onPress={replay}
      style={styles.button}
    >
      <RotateCcw color={color} size={16} />
      <Text style={[styles.text, { color }]}>Replay onboarding</Text>
    </MotionPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    gap: 7,
    paddingHorizontal: 12,
  },
  text: {
    ...getFontConfig(fontFamilies.body, '600'),
    fontSize: 14,
    textAlign: 'center',
    flexShrink: 1,
  },
});

import { StyleSheet, Text, View } from 'react-native';
import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { MotionPressable } from '../../components/atoms/MotionPressable';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import { useHomeTheme } from '../home/homeTheme';

export function ProfileRow({
  icon: Icon,
  title,
  detail,
  onPress,
  gold = false,
}: {
  icon: LucideIcon;
  title: string;
  detail: string;
  onPress: () => void;
  gold?: boolean;
}) {
  const c = useHomeTheme();
  return (
    <MotionPressable
      accessibilityLabel={`${title}. ${detail}`}
      onPress={onPress}
      style={[s.row, { borderColor: c.line }]}
    >
      <View style={[s.icon, { backgroundColor: gold ? c.ivory : c.soft }]}>
        <Icon size={21} strokeWidth={1.8} color={gold ? c.gold : c.accent} />
      </View>
      <View style={s.copy}>
        <Text style={[profileType.title, { color: c.ink }]}>{title}</Text>
        <Text style={[profileType.detail, { color: c.muted }]}>{detail}</Text>
      </View>
      <ChevronRight size={18} color={c.muted} />
    </MotionPressable>
  );
}
export const profileType = StyleSheet.create({
  title: {
    ...getFontConfig(fontFamilies.headline, '800'),
    fontSize: 16,
    includeFontPadding: false,
  },
  detail: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 13,
    lineHeight: 20,
  },
  label: {
    ...getFontConfig(fontFamilies.body, '700'),
    fontSize: 13,
    includeFontPadding: false,
  },
  section: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    fontSize: 26,
    includeFontPadding: false,
    flexShrink: 1,
  },
});
const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 74,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1, gap: 3 },
});

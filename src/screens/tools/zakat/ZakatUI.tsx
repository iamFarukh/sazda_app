import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { ToolsStackParamList } from '../../../navigation/types';
import { ArrowLeft, ChevronRight, type LucideIcon } from 'lucide-react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { motion } from '../../../theme/motion';
import { FocusedStatusBar } from '../../../components/atoms/FocusedStatusBar';
import { MotionPressable } from '../../../components/atoms/MotionPressable';
import { fontFamilies, getFontConfig } from '../../../theme/typography';
import { useZakatStore } from '../../../store/zakatStore';
import {
  deriveCycle,
  formatInrPaise,
  paymentsForCycle,
  pickActiveCycle,
  type ZakatPayment,
  PAYMENT_CATEGORY_LABEL,
  prettyDate,
} from '../../../features/zakat';
import { useThemePalette } from '../../../theme/useThemePalette';
import { sanctuary as sky, useHomeTheme } from '../../home/homeTheme';
export { sky, useHomeTheme };
export const night = '#082432';
export const useNav = () =>
  useNavigation<NativeStackNavigationProp<ToolsStackParamList>>();
export const useActiveCycle = () =>
  useZakatStore(s =>
    pickActiveCycle(s.cyclesById, s.cycleIds, s.activeCycleId),
  );
// A store write replaces the payment map. Share its sorted lists between
// the dashboard and detail screens, without retaining old account data.
const ledgers = new WeakMap<
  Record<string, ZakatPayment>,
  Map<string, ZakatPayment[]>
>();
function sortedLedger(all: Record<string, ZakatPayment>, key: string) {
  let cache = ledgers.get(all);
  if (!cache) {
    cache = new Map();
    ledgers.set(all, cache);
  }
  const existing = cache.get(key);
  if (existing) return existing;
  const rows = paymentsForCycle(all, key);
  cache.set(key, rows);
  return rows;
}
export function useLedger(id?: string) {
  const cycle = useZakatStore(s =>
    id
      ? s.cyclesById[id]
      : pickActiveCycle(s.cyclesById, s.cycleIds, s.activeCycleId),
  );
  const all = useZakatStore(s => s.paymentsById);
  const key = cycle?.id;
  const payments = useMemo(
    () => (key ? sortedLedger(all, key) : []),
    [key, all],
  );
  const balance = useMemo(
    () => (cycle ? deriveCycle(cycle, payments) : null),
    [cycle, payments],
  );
  return { cycle, payments, balance };
}

export function Page({
  title,
  children,
  action,
  hero,
  list = false,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
  hero?: ReactNode;
  list?: boolean;
}) {
  const nav = useNav();
  const c = useHomeTheme();
  const { top, left, right } = useSafeAreaInsets();
  const gutter = Math.max(left, right, 18);
  return (
    <View style={[z.flex, { backgroundColor: c.paper }]}>
      <FocusedStatusBar barStyle="light-content" />
      <View
        style={[
          z.header,
          { paddingTop: top + 4, paddingHorizontal: gutter - 6 },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={() => nav.goBack()}
          style={({ pressed }) => [z.hit, pressed && z.pressed]}
        >
          <ArrowLeft size={23} color={sky.ink} />
        </Pressable>
        <Text accessibilityRole="header" style={[z.title, z.flex, z.center]}>
          {title}
        </Text>
        {action ?? <View style={z.hit} />}
      </View>
      {list ? (
        children
      ) : (
        <KeyboardAvoidingView
          style={z.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            keyboardDismissMode={
              Platform.OS === 'ios' ? 'interactive' : 'on-drag'
            }
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={z.scroll}
          >
            {hero && (
              <View style={[z.hero, { paddingHorizontal: gutter }]}>
                <View style={[z.column, z.heroContent]}>{hero}</View>
              </View>
            )}
            <View style={z.seam}>
              <View style={[z.curve, { backgroundColor: c.paper }]} />
            </View>
            <View style={[z.column, z.body, { paddingHorizontal: gutter }]}>
              {children}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}
export function Label({
  children,
  muted = false,
  accent = false,
}: {
  children: ReactNode;
  muted?: boolean;
  accent?: boolean;
}) {
  const c = useHomeTheme();
  return (
    <Text
      style={[
        muted ? z.note : z.label,
        { color: muted ? c.muted : accent ? c.accent : c.ink },
      ]}
    >
      {children}
    </Text>
  );
}
export function Heading({ children }: { children: ReactNode }) {
  const c = useHomeTheme();
  return (
    <Text accessibilityRole="header" style={[z.heading, { color: c.ink }]}>
      {children}
    </Text>
  );
}
export function Button({
  label,
  onPress,
  icon: Icon,
  soft,
  danger,
  disabled,
}: {
  label: string;
  onPress: () => void;
  icon?: LucideIcon;
  soft?: boolean;
  danger?: boolean;
  disabled?: boolean;
}) {
  const c = useHomeTheme();
  const { colors } = useThemePalette();
  const backgroundColor = danger ? 'transparent' : soft ? c.soft : c.accent;
  const color = danger ? colors.error : soft ? c.accent : c.paper;
  return (
    <MotionPressable
      disabled={disabled}
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={[z.button, { backgroundColor }, disabled && z.disabled]}
      onPress={onPress}
    >
      {Icon && <Icon size={20} color={color} />}
      <Text style={[z.label, z.center, { color }]}>{label}</Text>
    </MotionPressable>
  );
}
export function LinkRow({
  title,
  detail,
  icon: Icon,
  onPress,
  gold = false,
}: {
  title: string;
  detail?: string;
  icon: LucideIcon;
  onPress: () => void;
  gold?: boolean;
}) {
  const c = useHomeTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        z.item,
        { borderColor: c.line },
        pressed && z.pressed,
      ]}
    >
      <View style={[z.icon, { backgroundColor: gold ? c.ivory : c.soft }]}>
        <Icon size={21} color={gold ? c.gold : c.accent} />
      </View>
      <View style={[z.flex, z.tight]}>
        <Label>{title}</Label>
        {!!detail && <Label muted>{detail}</Label>}
      </View>
      <ChevronRight size={18} color={c.muted} />
    </Pressable>
  );
}
export function Money({
  amount,
  hero = false,
}: {
  amount: number | null;
  hero?: boolean;
}) {
  const c = useHomeTheme();
  return (
    <Text
      adjustsFontSizeToFit
      numberOfLines={1}
      style={[hero ? z.big : z.money, { color: hero ? sky.ink : c.ink }]}
    >
      {amount === null ? '—' : formatInrPaise(amount)}
    </Text>
  );
}
export function Field({
  label,
  money,
  extra,
  ...input
}: TextInputProps & { label: string; money?: boolean; extra?: ReactNode }) {
  const c = useHomeTheme();
  return (
    <View style={z.tight}>
      <View style={z.line}>
        <Label>{label}</Label>
        {extra}
      </View>
      <View
        style={[z.field, { backgroundColor: c.surface, borderColor: c.line }]}
      >
        {money && <Text style={[z.money, { color: c.muted }]}>₹</Text>}
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor={c.muted}
          selectionColor={c.accent}
          keyboardType={money ? 'decimal-pad' : 'default'}
          placeholder={money ? '0.00' : undefined}
          returnKeyType="done"
          maxLength={money ? 24 : 120}
          {...input}
          style={[z.input, { color: c.ink }, money && z.numeric]}
        />
      </View>
    </View>
  );
}
export function Choice({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const c = useHomeTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        z.choice,
        {
          backgroundColor: selected ? c.accent : c.surface,
          borderColor: selected ? c.accent : c.line,
        },
        pressed && z.pressed,
      ]}
    >
      <Text style={[z.choiceLabel, { color: selected ? c.paper : c.ink }]}>
        {label}
      </Text>
    </Pressable>
  );
}
export function Meter({
  fraction,
  dark = false,
}: {
  fraction: number;
  dark?: boolean;
}) {
  const c = useHomeTheme();
  const reduced = useReducedMotion();
  const initial = reduced ? fraction : 0;
  const value = useSharedValue(initial);
  const last = useRef(initial);
  useEffect(() => {
    if (last.current === fraction) return;
    last.current = fraction;
    value.value = reduced
      ? fraction
      : withTiming(fraction, {
          duration: 320,
          easing: Easing.bezier(...motion.soft),
        });
  }, [fraction, reduced, value]);
  const trackColor = dark ? '#33545C' : c.line;
  const bar = useAnimatedStyle(() => ({
    transform: [{ scaleX: value.value }],
  }));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.floor(fraction * 100) }}
      style={[z.track, { backgroundColor: trackColor }]}
    >
      <Animated.View
        style={[z.fill, { backgroundColor: dark ? sky.accent : c.accent }, bar]}
      />
    </View>
  );
}
export function PaymentRow({
  payment,
  readOnly,
}: {
  payment: ZakatPayment;
  readOnly?: boolean;
}) {
  const nav = useNav();
  const c = useHomeTheme();
  return (
    <Pressable
      disabled={readOnly}
      accessibilityRole={readOnly ? 'text' : 'button'}
      onPress={() =>
        nav.navigate('ZakatAddPayment', {
          cycleId: payment.cycleId,
          paymentId: payment.id,
        })
      }
      style={({ pressed }) => [
        z.item,
        { borderColor: c.line },
        pressed && z.pressed,
      ]}
    >
      <View style={[z.flex, z.tight]}>
        <Label>{PAYMENT_CATEGORY_LABEL[payment.category] ?? 'Other'}</Label>
        <Label muted>{prettyDate(payment.paidAtIso)}</Label>
        {!!payment.note && (
          <Text
            numberOfLines={readOnly ? undefined : 2}
            style={[z.note, { color: c.muted }]}
          >
            {payment.note}
          </Text>
        )}
      </View>
      <View style={z.amountColumn}>
        <Money amount={payment.amountPaise} />
      </View>
      {!readOnly && <ChevronRight size={17} color={c.muted} />}
    </Pressable>
  );
}
export function Missing({ title }: { title: string }) {
  return (
    <Page title={title}>
      <Heading>Record unavailable</Heading>
      <Label muted>Return to Zakat and select a cycle to continue.</Label>
    </Page>
  );
}
const bold = getFontConfig(fontFamilies.headline, '800');
const body = getFontConfig(fontFamilies.body, '600');
const strong = getFontConfig(fontFamilies.body, '700');
export const z = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingBottom: 36 },
  listTop: { paddingTop: 18 },
  center: { textAlign: 'center' },
  header: {
    backgroundColor: night,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 6,
  },
  hit: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { ...bold, color: sky.ink, fontSize: 22, letterSpacing: -0.4 },
  pressed: { opacity: 0.57 },
  disabled: { opacity: 0.5 },
  hero: { backgroundColor: night, paddingBottom: 22, paddingTop: 9 },
  heroContent: { gap: 12 },
  seam: { backgroundColor: night },
  curve: { height: 23, borderTopLeftRadius: 27, borderTopRightRadius: 27 },
  column: { width: '100%', maxWidth: 640, alignSelf: 'center' },
  body: { gap: 18, paddingHorizontal: 18 },
  label: { ...strong, fontSize: 15, flexShrink: 1 },
  note: { ...body, fontSize: 13, lineHeight: 20, flexShrink: 1 },
  heading: { ...bold, fontSize: 20, letterSpacing: -0.35 },
  kicker: { ...strong, fontSize: 14, color: sky.accent, flexShrink: 1 },
  detail: {
    ...body,
    fontSize: 14,
    color: sky.muted,
    flexShrink: 1,
    lineHeight: 21,
  },
  big: {
    ...bold,
    fontSize: 38,
    fontVariant: ['tabular-nums'],
    letterSpacing: -1,
  },
  money: {
    ...bold,
    fontSize: 18,
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
  },
  line: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 9,
    flexWrap: 'wrap',
  },
  item: {
    minHeight: 72,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  icon: {
    width: 43,
    height: 43,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tight: { gap: 5 },
  group: { gap: 12 },
  button: {
    minHeight: 52,
    borderRadius: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 10,
    gap: 8,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    gap: 8,
    minHeight: 54,
  },
  input: {
    ...body,
    fontSize: 16,
    flex: 1,
    paddingVertical: 13,
    paddingHorizontal: 0,
  },
  numeric: { ...bold, fontSize: 19, fontVariant: ['tabular-nums'] },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceLabel: { ...strong, fontSize: 14 },
  track: { height: 8, borderRadius: 5, overflow: 'hidden' },
  fill: {
    ...StyleSheet.absoluteFill,
    transformOrigin: 'left center',
    borderRadius: 5,
  },
  amountColumn: { maxWidth: '46%' },
  card: { borderRadius: 22, padding: 17, gap: 12 },
});

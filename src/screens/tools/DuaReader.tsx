import { useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useMMKVBoolean } from 'react-native-mmkv';
import { TrueSheet } from '@lodev09/react-native-true-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  ChevronDown,
  X,
} from 'lucide-react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  LinearTransition,
  useReducedMotion,
} from 'react-native-reanimated';
import { MotionPressable } from '../../components/atoms/MotionPressable';
import { useTrueSheetOpenSync } from '../../hooks/useTrueSheetOpenSync';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import { motion } from '../../theme/motion';
import { useHomeTheme } from '../home/homeTheme';
import { mmkv } from '../../services/storage';
import type { DailyDua } from '../../data/dailyDuas';

const turn = {
  transitionProperty: 'transform',
  transitionDuration: 190,
} as const;
const fadeIn = FadeIn.duration(155);
const fadeOut = FadeOut.duration(105);
const resize = LinearTransition.duration(235).easing(
  Easing.bezier(...motion.soft),
);

export function SaveDua({
  dua,
  saved,
  toggle,
}: {
  dua: DailyDua;
  saved: boolean;
  toggle: (id: string) => void;
}) {
  const c = useHomeTheme();
  return (
    <MotionPressable
      accessibilityLabel={
        saved ? `Remove ${dua.title} from saved duas` : `Save ${dua.title}`
      }
      accessibilityState={{ selected: saved }}
      onPress={() => toggle(dua.id)}
      style={s.hit}
      pressedScale={0.88}
    >
      <Bookmark
        color={saved ? c.accent : c.muted}
        fill={saved ? c.accent : 'none'}
        size={21}
        strokeWidth={1.75}
      />
    </MotionPressable>
  );
}

function HindiSection({
  label,
  body,
  preference,
}: {
  label: string;
  body: string;
  preference: string;
}) {
  const c = useHomeTheme();
  const reduced = useReducedMotion();
  const [expanded = true, setExpanded] = useMMKVBoolean(preference, mmkv);
  return (
    <Animated.View
      layout={reduced ? undefined : resize}
      style={[s.section, { borderColor: c.line }]}
    >
      <MotionPressable
        accessibilityState={{ expanded }}
        accessibilityLabel={label}
        onPress={() => setExpanded(!expanded)}
        style={s.row}
      >
        <Text style={[s.sectionTitle, { color: c.accent }]}>{label}</Text>
        <Animated.View style={[!reduced && turn, expanded && s.up]}>
          <ChevronDown size={18} color={c.muted} />
        </Animated.View>
      </MotionPressable>
      {/* Clip at the measured width. Remounting individual text animations
          would leave the previous pronunciation over the next page. */}
      <Animated.View
        layout={reduced ? undefined : resize}
        accessibilityElementsHidden={!expanded}
        importantForAccessibility={expanded ? 'auto' : 'no-hide-descendants'}
        style={[s.clip, !expanded && s.collapsed]}
      >
        <Text style={[s.hindi, { color: c.ink }]}>{body}</Text>
      </Animated.View>
    </Animated.View>
  );
}

export type Reading = { collection: DailyDua[]; start: number };
export function DuaReader({
  reading,
  saved,
  toggle,
  close,
}: {
  reading: Reading;
  saved: ReadonlySet<string>;
  toggle: (id: string) => void;
  close: () => void;
}) {
  const c = useHomeTheme();
  const reduced = useReducedMotion();
  const { bottom } = useSafeAreaInsets();
  const ref = useRef<TrueSheet>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const dismissed = useTrueSheetOpenSync(ref, true, close);
  const [index, setIndex] = useState(reading.start);
  const [footer, setFooter] = useState(78 + bottom);
  const item = reading.collection[index];
  const total = reading.collection.length;
  const move = (delta: number) => {
    scroll.current?.scrollTo({ y: 0, animated: false });
    setIndex(current => Math.min(total - 1, Math.max(0, current + delta)));
  };
  return (
    <TrueSheet
      ref={ref}
      detents={[0.875]}
      cornerRadius={28}
      backgroundColor={c.paper}
      scrollable
      grabber={false}
      insetAdjustment="never"
      onDidDismiss={dismissed}
      footer={
        total > 1 ? (
          <View
            onLayout={event => setFooter(event.nativeEvent.layout.height)}
            style={[
              s.nav,
              {
                backgroundColor: c.surface,
                borderColor: c.line,
                paddingBottom: Math.max(12, bottom + 6),
              },
            ]}
          >
            <MotionPressable
              disabled={index === 0}
              accessibilityState={{ disabled: index === 0 }}
              accessibilityLabel="Previous dua"
              style={[
                s.round,
                { backgroundColor: c.soft },
                index === 0 && s.disabled,
              ]}
              onPress={() => move(-1)}
            >
              <ArrowLeft size={21} color={c.accent} />
            </MotionPressable>
            <Text style={[s.count, { color: c.muted }]}>
              {index + 1} of {total}
            </Text>
            <MotionPressable
              disabled={index === total - 1}
              accessibilityState={{ disabled: index === total - 1 }}
              accessibilityLabel="Next dua"
              style={[
                s.round,
                { backgroundColor: c.accent },
                index === total - 1 && s.disabled,
              ]}
              onPress={() => move(1)}
            >
              <ArrowRight size={21} color={c.paper} />
            </MotionPressable>
          </View>
        ) : undefined
      }
    >
      <View style={[s.grab, { backgroundColor: c.muted }]} />
      <View style={s.header}>
        <MotionPressable
          style={s.hit}
          accessibilityLabel="Close dua"
          onPress={() => ref.current?.dismiss(!reduced)}
        >
          <X size={22} color={c.ink} />
        </MotionPressable>
        <Text style={[s.headerText, { color: c.ink }]}>Daily duas</Text>
        <SaveDua dua={item} saved={saved.has(item.id)} toggle={toggle} />
      </View>
      <ScrollView
        ref={scroll}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: total > 1 ? footer + 24 : bottom + 28,
        }}
      >
        <Animated.View
          key={item.id}
          entering={reduced ? undefined : fadeIn}
          exiting={reduced ? undefined : fadeOut}
          style={s.page}
        >
          <Text
            accessibilityRole="header"
            accessibilityLiveRegion="polite"
            style={[s.title, { color: c.ink }]}
          >
            {item.title}
          </Text>
          <Text style={[s.source, { color: c.gold }]}>{item.source}</Text>
          <View style={s.ornament}>
            <View style={[s.rule, { backgroundColor: c.gold }]} />
            <View style={[s.diamond, { backgroundColor: c.gold }]} />
            <View style={[s.rule, { backgroundColor: c.gold }]} />
          </View>
          <Text selectable style={[s.arabic, { color: c.ink }]}>
            {item.arabic}
          </Text>
          {!!item.note && (
            <Text style={[s.note, { color: c.muted }]}>{item.note}</Text>
          )}
          <HindiSection
            preference="duas-hindi-sound"
            label="Hindi pronunciation"
            body={item.transliteration}
          />
          <HindiSection
            preference="duas-hindi-meaning"
            label="Hindi meaning"
            body={item.meaning}
          />
        </Animated.View>
      </ScrollView>
    </TrueSheet>
  );
}
const bold = getFontConfig(fontFamilies.body, '700');
const headline = getFontConfig(fontFamilies.headline, '800');
const s = StyleSheet.create({
  hit: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  grab: {
    height: 4,
    width: 36,
    borderRadius: 2,
    opacity: 0.28,
    alignSelf: 'center',
    marginTop: 10,
  },
  headerText: { ...headline, fontSize: 18, flexShrink: 1, textAlign: 'center' },
  page: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    paddingHorizontal: 23,
    paddingTop: 16,
  },
  title: {
    ...headline,
    fontSize: 26,
    textAlign: 'center',
    includeFontPadding: false,
  },
  source: { ...bold, fontSize: 14, textAlign: 'center', marginTop: 8 },
  ornament: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 25,
    marginBottom: 16,
  },
  diamond: { height: 7, width: 7, transform: [{ rotate: '45deg' }] },
  rule: { height: 1, width: 35, opacity: 0.5 },
  arabic: {
    ...getFontConfig(fontFamilies.arabic, '400'),
    fontSize: 30,
    lineHeight: 55,
    writingDirection: 'rtl',
    textAlign: 'center',
    paddingBottom: 22,
  },
  note: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    paddingBottom: 16,
  },
  section: { borderTopWidth: 1 },
  row: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sectionTitle: { ...bold, fontSize: 15, flexShrink: 1 },
  clip: { overflow: 'hidden' },
  collapsed: { height: 0 },
  hindi: { fontSize: 18, lineHeight: 30, paddingBottom: 21 },
  up: { transform: [{ rotate: '180deg' }] },
  nav: {
    borderTopWidth: 1,
    paddingTop: 12,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  count: {
    ...bold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    flexShrink: 1,
    textAlign: 'center',
  },
  round: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.38 },
});

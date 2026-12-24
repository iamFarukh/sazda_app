import { memo, useCallback, useRef, useState, type ComponentRef } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, { useReducedMotion, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TrueSheet } from '@lodev09/react-native-true-sheet';
import { ArrowRight, Check, X } from 'lucide-react-native';
import { MotionPressable } from '../../atoms/MotionPressable';
import { useTrueSheetOpenSync } from '../../../hooks/useTrueSheetOpenSync';
import { fontFamilies, getFontConfig } from '../../../theme/typography';
import {
  sanctuary as sky,
  useHomeTheme,
} from '../../../screens/home/homeTheme';
import { hapticLight } from '../../../utils/appHaptics';
import {
  PHASE_ORDER,
  TARGETS,
  TASBEEH_DISPLAY_TITLE,
  useTasbeehStore,
} from '../../../store/tasbeehStore';
import {
  DHIKR_BY_ID,
  DHIKR_LIST,
  type Dhikr,
  type DhikrId,
} from '../../../store/tasbeehDhikr';

type Selection = DhikrId | 'salah';
const forest = '#0A493F';
const cordGold = '#A88D5A';
const clear = 'transparent';
const fade = {
  transitionProperty: 'backgroundColor',
  transitionDuration: 155,
} as const;
const checkIn = ZoomIn.duration(155);

function Selected({ gold = false }: { gold?: boolean }) {
  const c = useHomeTheme();
  const reduced = useReducedMotion();
  return (
    <Animated.View
      entering={reduced ? undefined : checkIn}
      style={[s.tick, { backgroundColor: gold ? sky.accent : c.accent }]}
    >
      <Check size={14} color={gold ? sky.paper : c.paper} strokeWidth={3} />
    </Animated.View>
  );
}

type Option = {
  checked: boolean;
  compact: boolean;
  choose: (value: Selection) => void;
};

const Sequence = memo(function SalahSequence({
  checked,
  compact,
  choose,
}: Option) {
  const c = useHomeTheme();
  const reduced = useReducedMotion();
  const ink = checked ? sky.ink : c.ink;
  return (
    <MotionPressable
      accessibilityRole="radio"
      accessibilityState={{ checked }}
      accessibilityLabel="After Salah sequence. SubhanAllah 33, Alhamdulillah 33 and Allahu Akbar 34"
      onPress={() => choose('salah')}
    >
      <Animated.View
        style={[
          s.sequence,
          !reduced && fade,
          {
            backgroundColor: checked ? forest : c.surface,
            borderColor: checked ? forest : c.line,
          },
        ]}
      >
        <View style={s.line}>
          <Text style={[s.sequenceTitle, { color: ink }]}>After Salah</Text>
          {checked && <Selected gold />}
        </View>
        <View style={[s.steps, compact && s.stacked]}>
          {!compact && (
            <View
              style={[s.cord, { backgroundColor: checked ? cordGold : c.line }]}
            />
          )}
          {PHASE_ORDER.map(phase => (
            <View key={phase} style={compact ? s.shortStep : s.step}>
              <View
                style={[
                  s.bead,
                  { backgroundColor: checked ? sky.accent : c.ivory },
                ]}
              >
                <Text
                  allowFontScaling={false}
                  style={[s.amount, { color: checked ? sky.paper : c.gold }]}
                >
                  {TARGETS[phase]}
                </Text>
              </View>
              <Text style={[s.phase, { color: ink }]}>
                {TASBEEH_DISPLAY_TITLE[phase]}
              </Text>
            </View>
          ))}
        </View>
      </Animated.View>
    </MotionPressable>
  );
});

const Phrase = memo(function PhraseRow({
  item,
  checked,
  choose,
  compact,
}: Option & { item: Dhikr }) {
  const c = useHomeTheme();
  const reduced = useReducedMotion();
  const stack = compact || item.title.length > 18 || item.arabic.length > 30;
  return (
    <MotionPressable
      accessibilityRole="radio"
      accessibilityState={{ checked }}
      accessibilityLabel={`${item.title}. ${item.meaning}`}
      onPress={() => choose(item.id)}
      pressedScale={0.985}
    >
      <Animated.View
        style={[
          s.row,
          !reduced && fade,
          { backgroundColor: checked ? c.soft : clear },
        ]}
      >
        <View style={[s.line, stack && s.stacked]}>
          <View style={s.rowHeading}>
            <Text style={[s.title, { color: checked ? c.accent : c.ink }]}>
              {item.title}
            </Text>
            {checked && <Selected />}
          </View>
          <Text
            style={[s.arabic, { color: c.gold }]}
            maxFontSizeMultiplier={1.35}
          >
            {item.arabic}
          </Text>
        </View>
        <Text style={[s.meaning, { color: c.muted }]}>{item.meaning}</Text>
      </Animated.View>
    </MotionPressable>
  );
});

export function DhikrSheet({
  close,
  onReset,
}: {
  close: () => void;
  onReset: () => void;
}) {
  const c = useHomeTheme();
  const { width, fontScale } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const compact = width / fontScale < 365;
  const sheet = useRef<TrueSheet>(null);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const activeY = useRef(0);
  const [footerHeight, setFooterHeight] = useState(92 + bottom);
  const didDismiss = useTrueSheetOpenSync(sheet, true, close);
  const reduced = useReducedMotion();
  const [session] = useState(() => {
    const {
      goalMode,
      dhikr,
      phaseIndex,
      currentCount,
      getTarget,
      hapticsEnabled,
    } = useTasbeehStore.getState();
    const current: Selection =
      goalMode === 'traditional33'
        ? 'salah'
        : DHIKR_BY_ID[dhikr]?.id ?? 'subhan';
    return {
      current,
      phaseIndex,
      currentCount,
      target: getTarget(),
      hapticsEnabled,
    };
  });
  const { current, phaseIndex, currentCount } = session;
  const [picked, setPicked] = useState<Selection>(current);
  const closing = useRef(false);
  const confirmed = useRef<Selection | null>(null);
  const changed = picked !== current;
  const started = currentCount > 0 || phaseIndex > 0;
  const target = current === 'salah' ? 100 : session.target;
  const singleGoal = target === 1 ? '1 time' : `${target} times`;
  const name = picked === 'salah' ? 'After Salah' : DHIKR_BY_ID[picked].title;
  const phase = PHASE_ORDER[phaseIndex] ?? 'subhan';
  const progress = `${currentCount} of ${session.target}`;
  const detail =
    !changed && started
      ? current === 'salah'
        ? `${TASBEEH_DISPLAY_TITLE[phase]} · ${progress}`
        : progress
      : picked === 'salah'
      ? '33 · 33 · 34'
      : singleGoal;
  const action = started ? (changed ? 'Switch' : 'Resume') : 'Start';

  const choose = useCallback(
    (value: Selection) => {
      if (closing.current) return;
      setPicked(value);
      if (session.hapticsEnabled) hapticLight();
    },
    [session.hapticsEnabled],
  );

  // Only the explicit action commits. Native Back, the scrim, the close
  // button and a swipe down all discard the draft, even during a press.
  const dismiss = async (apply: boolean) => {
    if (closing.current || !sheet.current) return;
    closing.current = true;
    if (apply && changed) confirmed.current = picked;
    try {
      await sheet.current.dismiss(!reduced);
    } catch {
      confirmed.current = null;
      closing.current = false;
    }
  };
  const dismissed = () => {
    const next = confirmed.current;
    confirmed.current = null;
    if (next) {
      const store = useTasbeehStore.getState();
      if (next === 'salah') store.setGoalMode('traditional33');
      else store.chooseDhikr(next);
      onReset();
    }
    didDismiss();
  };

  return (
    <TrueSheet
      ref={sheet}
      backgroundColor={c.paper}
      grabber={false}
      cornerRadius={28}
      detents={[0.88]}
      scrollable
      insetAdjustment="never"
      onDidPresent={() => {
        if (activeY.current > 200)
          list.current?.scrollTo({ y: activeY.current - 84, animated: false });
      }}
      onDidDismiss={dismissed}
      footer={
        <View
          onLayout={e => setFooterHeight(e.nativeEvent.layout.height)}
          style={[
            s.footer,
            {
              paddingBottom: Math.max(14, bottom + 8),
              backgroundColor: c.surface,
              borderTopColor: c.line,
            },
          ]}
        >
          {changed && started && (
            <Text
              accessibilityLiveRegion="polite"
              style={[s.notice, { color: c.muted }]}
            >
              Switching resets this count. Completed cycles are kept.
            </Text>
          )}
          <View style={s.line}>
            <View style={s.summary} accessibilityLiveRegion="polite">
              <Text style={[s.title, { color: c.ink }]}>{name}</Text>
              <Text style={[s.meaning, { color: c.muted }]}>{detail}</Text>
            </View>
            <MotionPressable
              style={[s.apply, { backgroundColor: c.accent }]}
              accessibilityLabel={action}
              accessibilityHint={
                changed && started
                  ? 'Starts a new count and keeps completed cycles'
                  : undefined
              }
              onPress={() => dismiss(true)}
            >
              <Text
                maxFontSizeMultiplier={1.3}
                style={[s.applyText, { color: c.paper }]}
              >
                {action}
              </Text>
              <ArrowRight size={18} color={c.paper} />
            </MotionPressable>
          </View>
        </View>
      }
    >
      <View style={[s.handle, { backgroundColor: c.muted }]} />
      <View style={s.header}>
        <Text accessibilityRole="header" style={[s.h1, { color: c.ink }]}>
          Choose dhikr
        </Text>
        <MotionPressable
          accessibilityLabel="Close"
          style={s.close}
          onPress={() => dismiss(false)}
        >
          <View style={[s.closeIcon, { backgroundColor: c.soft }]}>
            <X color={c.ink} size={18} />
          </View>
        </MotionPressable>
      </View>
      <ScrollView
        ref={list}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[s.list, { paddingBottom: footerHeight + 18 }]}
      >
        <Sequence
          checked={picked === 'salah'}
          choose={choose}
          compact={compact}
        />
        <View style={[s.line, s.section]}>
          <Text style={[s.sectionTitle, { color: c.ink }]}>Single dhikr</Text>
          <Text style={[s.goal, { color: c.accent }]}>{singleGoal}</Text>
        </View>
        {DHIKR_LIST.map((item, i) => (
          <View
            key={item.id}
            onLayout={
              item.id === current
                ? e => {
                    activeY.current = e.nativeEvent.layout.y;
                  }
                : undefined
            }
          >
            {i > 0 && <View style={[s.divider, { backgroundColor: c.line }]} />}
            <Phrase
              item={item}
              checked={picked === item.id}
              choose={choose}
              compact={compact}
            />
          </View>
        ))}
      </ScrollView>
    </TrueSheet>
  );
}
const headline = getFontConfig(fontFamilies.headline, '800');
const bold = getFontConfig(fontFamilies.body, '700');
const s = StyleSheet.create({
  handle: {
    alignSelf: 'center',
    height: 4,
    width: 36,
    borderRadius: 2,
    opacity: 0.3,
    marginTop: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 22,
    paddingRight: 13,
    paddingTop: 8,
    paddingBottom: 12,
    gap: 8,
  },
  h1: { ...headline, fontSize: 23, flex: 1, includeFontPadding: false },
  close: {
    height: 44,
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { paddingHorizontal: 16 },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sequence: {
    borderWidth: 1,
    borderRadius: 21,
    paddingTop: 15,
    paddingBottom: 17,
    paddingHorizontal: 12,
  },
  sequenceTitle: { ...headline, fontSize: 17, marginLeft: 5, flexShrink: 1 },
  steps: { marginTop: 12, flexDirection: 'row' },
  step: { flex: 1, alignItems: 'center', gap: 6 },
  shortStep: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stacked: { flexDirection: 'column', alignItems: 'stretch', gap: 3 },
  bead: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
  },
  cord: {
    position: 'absolute',
    height: 1.5,
    left: '16.67%',
    right: '16.67%',
    top: 16,
  },
  amount: { ...headline, fontSize: 15, includeFontPadding: false },
  phase: { ...bold, fontSize: 12, flexShrink: 1, textAlign: 'center' },
  tick: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    paddingHorizontal: 7,
    marginTop: 22,
    marginBottom: 6,
    flexWrap: 'wrap',
  },
  sectionTitle: { ...headline, fontSize: 17 },
  goal: { ...bold, fontSize: 13 },
  row: {
    paddingHorizontal: 8,
    paddingVertical: 11,
    borderRadius: 14,
    gap: 2,
    minHeight: 66,
    justifyContent: 'center',
  },
  rowHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  title: { ...bold, fontSize: 15, lineHeight: 22, flexShrink: 1 },
  arabic: {
    ...getFontConfig(fontFamilies.arabic, '400'),
    fontSize: 22,
    lineHeight: 37,
    writingDirection: 'rtl',
    textAlign: 'right',
  },
  meaning: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 13,
    lineHeight: 19,
  },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 8 },
  footer: { borderTopWidth: 1, paddingHorizontal: 21, paddingTop: 13, gap: 10 },
  summary: { flex: 1, gap: 2 },
  notice: {
    ...getFontConfig(fontFamilies.body, '600'),
    fontSize: 13,
    lineHeight: 19,
  },
  apply: {
    minHeight: 48,
    paddingHorizontal: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    flexDirection: 'row',
    gap: 8,
  },
  applyText: { ...bold, fontSize: 15, includeFontPadding: false },
});

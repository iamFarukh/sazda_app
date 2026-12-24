import { motion } from '../../theme/motion';
import { useThemePalette } from '../../theme/useThemePalette';
import {
  memo,
  useCallback,
  useRef,
  useMemo,
  useState,
  type ComponentRef,
  type ReactNode,
} from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  useNavigation,
  useFocusEffect,
  useScrollToTop,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  ArrowRight,
  BookOpenText,
  CalendarDays,
  ChevronRight,
  HandCoins,
  ListChecks,
  CircleDotDashed,
} from 'lucide-react-native';
import Animated, {
  useSharedValue,
  useReducedMotion,
  useAnimatedScrollHandler,
  type SharedValue,
} from 'react-native-reanimated';
import {
  hero as tab,
  HeroCopy,
  TabTitle,
  tabArtWidth,
  tabNameSize,
  tabSceneSize,
} from '../../components/organisms/TabHero';
import { MotionPressable } from '../../components/atoms/MotionPressable';
import { FocusedStatusBar } from '../../components/atoms/FocusedStatusBar';
import { useLocalDay } from '../../hooks/useLocalDay';
import { usePrayerStreak } from '../../hooks/usePrayerStreak';
import type { ToolsStackParamList } from '../../navigation/types';
import { hijriLabel } from '../../utils/hijriCalendar';
import { useHijriStore } from '../../store/hijriStore';
import {
  TASBEEH_DISPLAY_TITLE,
  useTasbeehStore,
} from '../../store/tasbeehStore';
import { DHIKR_BY_ID } from '../../store/tasbeehDhikr';
import {
  FIVE_DAILY_PRAYERS,
  usePrayerTrackerStore,
} from '../../store/prayerTrackerStore';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import { sanctuary as sky, useHomeTheme } from '../home/homeTheme';
import { TasbeehArt } from './TasbeehArt';

type Nav = NativeStackNavigationProp<ToolsStackParamList, 'ToolsMain'>;

function tasbeehSnapshot() {
  const state = useTasbeehStore.getState();
  return {
    count: state.currentCount,
    goal: state.getTarget(),
    label:
      state.goalMode === 'traditional33'
        ? TASBEEH_DISPLAY_TITLE[state.getPhase()]
        : (DHIKR_BY_ID[state.dhikr] ?? DHIKR_BY_ID.subhan).title,
    resume:
      state.currentCount > 0 ||
      (state.goalMode === 'traditional33' && state.phaseIndex > 0),
  };
}

const TasbeehPreview = memo(function Preview({
  scroll,
}: {
  scroll: SharedValue<number>;
}) {
  const nav = useNavigation<Nav>();
  const { width, fontScale } = useWindowDimensions();
  const { solar } = useThemePalette();
  const [progress, setProgress] = useState(tasbeehSnapshot);
  // The counter screen can receive many taps while Tools is still mounted.
  useFocusEffect(
    useCallback(() => {
      const sync = () => {
        const next = tasbeehSnapshot();
        setProgress(old =>
          old.count === next.count &&
          old.goal === next.goal &&
          old.label === next.label &&
          old.resume === next.resume
            ? old
            : next,
        );
      };
      sync();
      return useTasbeehStore.subscribe(sync);
    }, []),
  );
  const { count, goal, label, resume } = progress;
  const compact = width / fontScale < 340;
  const narrow = width < 366 || fontScale > 1.14;
  const size = compact ? 0 : tabArtWidth(width, narrow);
  const action = resume ? 'Continue' : 'Start dhikr';
  const titleSize = tabNameSize(label, width, fontScale, size, narrow);
  return (
    <View style={[tab.sky, solar?.header]}>
      <MotionPressable
        style={[tab.scene, tabSceneSize(size)]}
        pressedScale={0.986}
        onPress={() => nav.navigate('Tasbeeh')}
        accessibilityLabel={`Tasbeeh. ${label}. ${count} of ${goal}. ${action}`}
      >
        {!compact && <TasbeehArt width={size} scroll={scroll} />}
        <HeroCopy scroll={scroll}>
          <View style={tab.eyebrow}>
            <CircleDotDashed color={sky.accent} size={16} />
            <Text style={tab.kicker} maxFontSizeMultiplier={1.3}>
              Tasbeeh
            </Text>
          </View>
          <Text
            style={[
              tab.name,
              {
                fontSize: titleSize,
                lineHeight: Math.round(titleSize * 1.24),
              },
            ]}
            maxFontSizeMultiplier={1.3}
            adjustsFontSizeToFit
            numberOfLines={1}
          >
            {label}
          </Text>
          <Text style={tab.verse}>
            {count} of {goal} {goal === 1 ? 'bead' : 'beads'}
          </Text>
          <View style={tab.action}>
            <Text style={tab.actionText} maxFontSizeMultiplier={1.3}>
              {action}
            </Text>
            <ArrowRight size={17} color={sky.paper} strokeWidth={2.2} />
          </View>
        </HeroCopy>
      </MotionPressable>
    </View>
  );
});

function Tool({
  name,
  description,
  icon,
  gold,
  open,
}: {
  name: string;
  description: string;
  icon: ReactNode;
  gold?: boolean;
  open: () => void;
}) {
  const c = useHomeTheme();
  return (
    <MotionPressable
      style={[s.tool, { borderColor: c.line }]}
      onPress={open}
      accessibilityLabel={`${name}. ${description}`}
    >
      <View style={[s.symbol, { backgroundColor: gold ? c.ivory : c.soft }]}>
        {icon}
      </View>
      <View style={s.toolCopy}>
        <Text style={[s.toolTitle, { color: c.ink }]}>{name}</Text>
        <Text style={[s.secondary, { color: c.muted }]}>{description}</Text>
      </View>
      <ChevronRight size={18} color={c.muted} />
    </MotionPressable>
  );
}

function ToolsList({ date }: { date: string }) {
  const c = useHomeTheme();
  const nav = useNavigation<Nav>();
  const offset = useHijriStore(s => s.offset);
  const lunar = useMemo(() => hijriLabel(date, offset), [date, offset]);
  const key = date.split('-').reverse().join('-');
  const log = usePrayerTrackerStore(st => st.byDay[key]);
  const streak = usePrayerStreak();
  const prayed = FIVE_DAILY_PRAYERS.filter(p => log?.[p] === 'prayed').length;
  const tracker = [
    `${prayed} of 5 prayed today`,
    streak ? `${streak} day streak` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <>
      <Tool
        name="Prayer tracker"
        description={tracker}
        icon={<ListChecks size={23} color={c.accent} />}
        open={() => nav.navigate('PrayerTracker')}
      />
      <Tool
        name="Daily duas"
        description="Arabic with Hindi meaning"
        icon={<BookOpenText size={24} color={c.accent} />}
        open={() => nav.navigate('DailyDuas')}
      />
      <Tool
        name="Hijri calendar"
        description={lunar ?? 'Dates and holidays'}
        gold
        icon={<CalendarDays size={23} color={c.gold} />}
        open={() => nav.navigate('HijriCalendar')}
      />
      <Tool
        name="Zakat"
        description="Calculate and track payments"
        icon={<HandCoins size={25} color={c.accent} />}
        open={() => nav.navigate('ZakatHome')}
      />
    </>
  );
}

export function ToolsHomeScreen() {
  const { solar } = useThemePalette();
  const c = useHomeTheme();
  const { top, left, right } = useSafeAreaInsets();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useSharedValue(0);
  const [viewport, setViewport] = useState(0);
  const reduced = useReducedMotion();
  const toTop = useCallback(
    () => scroll.current?.scrollTo({ y: 0, animated: !reduced }),
    [reduced],
  );
  const target = useMemo(() => ({ current: { scrollToTop: toTop } }), [toTop]);
  useScrollToTop(target);
  const onScroll = useAnimatedScrollHandler(event => {
    if (!reduced) offset.value = Math.min(260, event.contentOffset.y);
  });
  const todayDateKey = useLocalDay();
  return (
    <View
      style={[
        s.screen,
        { backgroundColor: c.paper, paddingLeft: left, paddingRight: right },
      ]}
    >
      <FocusedStatusBar barStyle="light-content" />
      <View
        style={[
          tab.top,
          solar && { backgroundColor: solar.sky },
          { paddingTop: top + 4 },
        ]}
      >
        <View style={tab.topRow}>
          <TabTitle name="Tools" scroll={offset} toTop={toTop} />
        </View>
      </View>
      <Animated.ScrollView
        ref={scroll}
        overScrollMode="never"
        showsVerticalScrollIndicator={false}
        onLayout={e => setViewport(e.nativeEvent.layout.height)}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        <TasbeehPreview scroll={offset} />
        <View style={s.paperWrap}>
          <View pointerEvents="none" style={s.cornerFill} />
          <Animated.View
            style={[
              tab.paper,
              solar?.fadePaper && !reduced && motion.paper,
              { backgroundColor: c.paper, minHeight: viewport },
            ]}
          >
            <View style={s.container}>
              <ToolsList date={todayDateKey} />
            </View>
          </Animated.View>
        </View>
      </Animated.ScrollView>
    </View>
  );
}

const body = getFontConfig(fontFamilies.body, '600');
const s = StyleSheet.create({
  screen: { flex: 1 },

  paperWrap: { marginTop: -1 },
  cornerFill: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 28,
    backgroundColor: sky.paper,
  },
  container: {
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
    paddingTop: 10,
    flexGrow: 1,
  },
  secondary: { ...body, fontSize: 13, lineHeight: 20 },
  tool: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 14,
  },
  toolCopy: { flex: 1, gap: 2 },
  symbol: {
    height: 46,
    width: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolTitle: { ...getFontConfig(fontFamilies.headline, '800'), fontSize: 16 },
});

import {
  memo,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
} from 'react';
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  useFocusEffect,
  useNavigation,
  usePreventRemove,
} from '@react-navigation/native';
import { useMMKVString } from 'react-native-mmkv';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Search,
  Sparkle,
  X,
} from 'lucide-react-native';
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  withTiming,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { MotionPressable } from '../../components/atoms/MotionPressable';
import { FocusedStatusBar } from '../../components/atoms/FocusedStatusBar';
import { hero } from '../../components/organisms/TabHero';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import { accountStorageKey } from '../../services/accountScope';
import { mmkv } from '../../services/storage';
import { DAILY_DUAS, DUA_TOPICS, type DailyDua } from '../../data/dailyDuas';
import { sanctuary as sky, useHomeTheme } from '../home/homeTheme';
import { DuaArt } from './DuaArt';
import { DuaReader, SaveDua, type Reading } from './DuaReader';
import { duaOfDay, filterDuas, searchDuas, type DuaFilter } from './duaLibrary';

const filters = ['All', 'Saved', ...DUA_TOPICS] as const;
const enter = FadeIn.duration(180);
const leave = FadeOut.duration(140);
const settle = LinearTransition.duration(220);
const keyFor = (item: DailyDua) => item.id;
const filterFade = {
  transitionProperty: 'backgroundColor',
  transitionDuration: 175,
} as const;

const Featured = memo(function FeaturedDua({
  scroll,
  open,
}: {
  scroll: SharedValue<number>;
  open: (reading: Reading) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  const [item, setItem] = useState(() => duaOfDay(new Date()));
  useFocusEffect(
    useCallback(() => {
      setItem(duaOfDay(new Date()));
    }, []),
  );
  const small = width / fontScale < 340;
  const artWidth = Math.min(178, Math.floor(width * (small ? 0.32 : 0.41)));
  return (
    <View style={[hero.sky, hero.top]}>
      <View
        style={[
          hero.scene,
          s.scene,
          { paddingRight: artWidth, minHeight: (artWidth * 254) / 208 + 14 },
        ]}
      >
        <DuaArt width={artWidth} scroll={scroll} />
        <View style={hero.eyebrow}>
          <Sparkle size={15} color={sky.accent} fill={sky.accent} />
          <Text style={[hero.kicker, s.shrink]}>Dua of the day</Text>
        </View>
        <Text style={[s.feature, small && s.small]} maxFontSizeMultiplier={1.4}>
          {item.title}
        </Text>
        <MotionPressable
          style={[hero.action, s.read]}
          accessibilityLabel={`Read today's dua, ${item.title}`}
          onPress={() =>
            open({ collection: DAILY_DUAS, start: DAILY_DUAS.indexOf(item) })
          }
        >
          <Text style={hero.actionText}>Read dua</Text>
          <ArrowRight color={sky.paper} size={17} />
        </MotionPressable>
      </View>
    </View>
  );
});

function Topics({
  filter,
  select,
}: {
  filter: DuaFilter;
  select: (topic: DuaFilter) => void;
}) {
  const c = useHomeTheme();
  const reduced = useReducedMotion();
  return (
    <View style={hero.seam}>
      <View style={[hero.paper, s.paper, { backgroundColor: c.paper }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={s.filters}
          overScrollMode="never"
        >
          {filters.map(topic => {
            const active = topic === filter;
            const color = active ? c.paper : c.ink;
            return (
              <MotionPressable
                key={topic}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={topic === 'All' ? 'All duas' : topic}
                onPress={() => select(topic)}
              >
                <Animated.View
                  style={[
                    s.chip,
                    !reduced && filterFade,
                    {
                      backgroundColor: active ? c.accent : c.surface,
                      borderColor: active ? c.accent : c.line,
                    },
                  ]}
                >
                  {topic === 'Saved' && <Bookmark color={color} size={15} />}
                  <Text style={[s.chipText, { color }]}>
                    {topic === 'All' ? `All ${DAILY_DUAS.length}` : topic}
                  </Text>
                </Animated.View>
              </MotionPressable>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

type ListProps = {
  saved: ReadonlySet<string>;
  toggle: (id: string) => void;
  open: (reading: Reading) => void;
};
const DuaRow = memo(function DuaListRow({
  item,
  saved,
  toggle,
  read,
  reveal,
}: {
  reveal?: SharedValue<number>;
  item: DailyDua;
  saved: boolean;
  toggle: (id: string) => void;
  read: (item: DailyDua) => void;
}) {
  const c = useHomeTheme();
  const fade = useAnimatedStyle(() => ({ opacity: reveal?.value ?? 1 }));
  return (
    <Animated.View style={[s.row, { borderBottomColor: c.line }, fade]}>
      <MotionPressable
        pressedScale={0.989}
        accessibilityLabel={`${item.title}. ${item.arabic}`}
        accessibilityHint="Read with Hindi pronunciation and meaning"
        onPress={() => read(item)}
        style={s.entry}
      >
        <View style={s.titleBlock}>
          <Text style={[s.name, { color: c.ink }]}>{item.title}</Text>
          <Text style={[s.source, { color: c.muted }]}>{item.source}</Text>
        </View>
        <Text style={[s.arabic, { color: c.accent }]}>{item.arabic}</Text>
      </MotionPressable>
      <View style={s.save}>
        <SaveDua dua={item} saved={saved} toggle={toggle} />
      </View>
    </Animated.View>
  );
});

function useDuaRows(
  items: DailyDua[],
  { open, saved, toggle }: ListProps,
  reveal?: SharedValue<number>,
) {
  const read = useCallback(
    (item: DailyDua) => {
      const start = items.indexOf(item);
      if (start >= 0) open({ collection: items, start });
    },
    [items, open],
  );
  return useCallback(
    ({ item }: { item: DailyDua }) => (
      <DuaRow
        item={item}
        saved={saved.has(item.id)}
        toggle={toggle}
        read={read}
        reveal={reveal}
      />
    ),
    [saved, toggle, read, reveal],
  );
}
function Empty({ search = false }: { search?: boolean }) {
  const c = useHomeTheme();
  const Icon = search ? Search : Bookmark;
  return (
    <View style={s.empty}>
      <Icon size={32} color={c.gold} />
      <Text style={[s.name, { color: c.ink }]}>
        {search ? 'No duas found' : 'No saved duas yet'}
      </Text>
      <Text style={[s.help, { color: c.muted }]}>
        {search
          ? 'Try another word or a verse number.'
          : 'Tap the bookmark beside a dua to keep it here.'}
      </Text>
    </View>
  );
}

const Library = memo(function DuaLibrary(props: ListProps) {
  const [filter, setFilter] = useState<DuaFilter>('All');
  const items = useMemo(
    () => filterDuas(filter, props.saved),
    [filter, props.saved],
  );
  // Only a category change fades the list. Scroll recycling, saving and
  // typing never replay an entrance or change a row's measured size.
  const reveal = useSharedValue(1);
  const previous = useRef(filter);
  const renderItem = useDuaRows(items, props, reveal);
  const scroll = useSharedValue(0);
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    if (previous.current === filter) return;
    previous.current = filter;
    if (reduced) return;
    reveal.value = 0.25;
    reveal.value = withTiming(1, { duration: 165 });
  }, [filter, reduced, reveal]);
  const onScroll = useAnimatedScrollHandler(event => {
    if (!reduced)
      scroll.value = Math.min(260, Math.max(0, event.contentOffset.y));
  });
  const header = useMemo(
    () => (
      <>
        <Featured open={props.open} scroll={scroll} />
        <Topics filter={filter} select={setFilter} />
      </>
    ),
    [props.open, scroll, filter],
  );
  return (
    <Animated.FlatList
      data={items}
      renderItem={renderItem}
      keyExtractor={keyFor}
      ListHeaderComponent={header}
      ListEmptyComponent={<Empty />}
      onScroll={onScroll}
      scrollEventThrottle={16}
      itemLayoutAnimation={filter === 'Saved' && !reduced ? settle : undefined}
      removeClippedSubviews={false}
      initialNumToRender={2}
      maxToRenderPerBatch={3}
      windowSize={3}
      overScrollMode="never"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={s.list}
    />
  );
});

function SearchPanel({ close, ...props }: ListProps & { close: () => void }) {
  const c = useHomeTheme();
  const reduced = useReducedMotion();
  const [query, setQuery] = useState('');
  const items = useMemo(() => searchDuas(query), [query]);
  const renderItem = useDuaRows(items, props);
  usePreventRemove(Platform.OS === 'ios', close);
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  const results = useRef<Animated.FlatList<DailyDua>>(null);
  useFocusEffect(
    useCallback(() => {
      const listener = BackHandler.addEventListener('hardwareBackPress', () => {
        close();
        return true;
      });
      return () => listener.remove();
    }, [close]),
  );
  const change = (value: string) => {
    results.current?.scrollToOffset({ offset: 0, animated: false });
    setQuery(value);
  };
  return (
    <Animated.View
      entering={reduced ? undefined : enter}
      exiting={reduced ? undefined : leave}
      style={[StyleSheet.absoluteFill, { backgroundColor: c.paper }]}
    >
      <KeyboardAvoidingView
        style={s.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[hero.top, s.bar]}>
          <MotionPressable
            style={s.hit}
            accessibilityLabel="Close search"
            onPress={close}
          >
            <ArrowLeft size={22} color={sky.ink} />
          </MotionPressable>
          <View style={s.search}>
            <TextInput
              ref={field}
              value={query}
              onChangeText={change}
              autoFocus
              autoCorrect={false}
              returnKeyType="search"
              placeholder="Search all duas"
              accessibilityLabel="Search all duas"
              placeholderTextColor={sky.muted}
              style={s.field}
            />
            <MotionPressable
              accessibilityLabel="Clear search"
              disabled={!query}
              style={[s.hit, !query && s.hidden]}
              onPress={() => {
                change('');
                field.current?.focus();
              }}
            >
              <X size={19} color={sky.ink} />
            </MotionPressable>
          </View>
        </View>
        <Animated.FlatList
          ref={results}
          data={items}
          renderItem={renderItem}
          keyExtractor={keyFor}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListEmptyComponent={<Empty search />}
          showsVerticalScrollIndicator={false}
          initialNumToRender={6}
          windowSize={5}
          removeClippedSubviews={false}
          contentContainerStyle={s.results}
        />
      </KeyboardAvoidingView>
    </Animated.View>
  );
}

function decodeSaved(value?: string) {
  return new Set(value ? value.split(',') : []);
}
export function DailyDuasScreen() {
  const nav = useNavigation();
  const c = useHomeTheme();
  const { top, left, right } = useSafeAreaInsets();
  const [search, setSearch] = useState(false);
  const [reading, setReading] = useState<Reading | null>(null);
  const [ids, writeIds] = useMMKVString(accountStorageKey('sazda-duas'), mmkv);
  const saved = useMemo(() => decodeSaved(ids), [ids]);
  const toggle = useCallback(
    (id: string) => {
      writeIds(value => {
        const next = decodeSaved(value);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next.size ? Array.from(next).join(',') : undefined;
      });
    },
    [writeIds],
  );
  const open = useCallback((next: Reading) => {
    Keyboard.dismiss();
    setReading(next);
  }, []);
  const closeSearch = useCallback(() => {
    Keyboard.dismiss();
    setSearch(false);
  }, []);
  return (
    <View
      style={[
        hero.top,
        s.fill,
        { paddingTop: top + 4, paddingLeft: left, paddingRight: right },
      ]}
    >
      <FocusedStatusBar barStyle="light-content" />
      <View style={s.fill}>
        <View
          pointerEvents={search ? 'none' : 'auto'}
          importantForAccessibility={search ? 'no-hide-descendants' : 'auto'}
          accessibilityElementsHidden={search}
          style={[s.fill, { backgroundColor: c.paper }]}
        >
          <View style={[hero.top, s.bar, s.cap]}>
            <MotionPressable
              style={s.hit}
              accessibilityLabel="Back to Tools"
              onPress={() => nav.goBack()}
            >
              <ArrowLeft size={22} color={sky.ink} />
            </MotionPressable>
            <Text accessibilityRole="header" style={s.heading}>
              Daily duas
            </Text>
            <MotionPressable
              style={s.hit}
              accessibilityLabel="Search duas"
              onPress={() => setSearch(true)}
            >
              <Search size={21} color={sky.ink} />
            </MotionPressable>
          </View>
          <Library open={open} saved={saved} toggle={toggle} />
        </View>
        {search && (
          <SearchPanel
            open={open}
            saved={saved}
            toggle={toggle}
            close={closeSearch}
          />
        )}
        {reading && (
          <DuaReader
            reading={reading}
            saved={saved}
            toggle={toggle}
            close={() => setReading(null)}
          />
        )}
      </View>
    </View>
  );
}
const bold = getFontConfig(fontFamilies.body, '700');
const regular = getFontConfig(fontFamilies.body, '500');
const headline = getFontConfig(fontFamilies.headline, '800');
const s = StyleSheet.create({
  fill: { flex: 1 },
  cap: { marginBottom: -1, zIndex: 1 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 13,
    minHeight: 60,
    paddingVertical: 5,
  },
  hit: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: {
    ...headline,
    color: sky.ink,
    fontSize: 22,
    includeFontPadding: false,
    flexShrink: 1,
    textAlign: 'center',
  },
  scene: { paddingTop: 12, paddingBottom: 24 },
  shrink: { flexShrink: 1 },
  feature: {
    ...headline,
    color: sky.ink,
    fontSize: 28,
    letterSpacing: -0.4,
    includeFontPadding: false,
  },
  small: { fontSize: 23 },
  read: { marginTop: 16, paddingHorizontal: 16 },
  paper: { paddingHorizontal: 0 },
  filters: { paddingHorizontal: 18, gap: 8, paddingTop: 18, paddingBottom: 5 },
  chip: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: 16,
    borderRadius: 24,
  },
  chipText: { ...bold, fontSize: 14, includeFontPadding: false },
  list: { paddingBottom: 26 },
  results: { paddingTop: 5, paddingBottom: 26 },
  row: {
    maxWidth: 640,
    width: '90%',
    alignSelf: 'center',
    borderBottomWidth: 1,
  },
  entry: { paddingVertical: 18 },
  titleBlock: { paddingRight: 48, gap: 4 },
  name: { ...headline, fontSize: 17, includeFontPadding: false },
  source: { ...regular, fontSize: 12, lineHeight: 18 },
  arabic: {
    ...getFontConfig(fontFamilies.arabic, '400'),
    textAlign: 'right',
    writingDirection: 'rtl',
    fontSize: 25,
    lineHeight: 45,
    marginTop: 7,
  },
  save: { position: 'absolute', right: -10, top: 12 },
  empty: { alignItems: 'center', padding: 36, gap: 10 },
  help: { ...regular, fontSize: 14, lineHeight: 21, textAlign: 'center' },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: sky.surface,
    borderRadius: 23,
    borderColor: sky.line,
    borderWidth: 1,
    marginLeft: 6,
  },
  field: {
    ...regular,
    fontSize: 16,
    color: sky.ink,
    flex: 1,
    paddingVertical: 7,
    paddingLeft: 16,
    minHeight: 44,
  },
  hidden: { opacity: 0 },
});

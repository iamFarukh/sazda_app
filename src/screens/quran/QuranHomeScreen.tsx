import { memo, useCallback, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Keyboard,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  useFocusEffect,
  useNavigation,
  useScrollToTop,
  type NavigationProp,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import {
  ArrowRight,
  BookOpen,
  BookOpenText,
  Bookmark,
  ChevronRight,
  CloudDownload,
  RefreshCw,
} from 'lucide-react-native';
import { MotionPressable } from '../../components/atoms/MotionPressable';
import { FocusedStatusBar } from '../../components/atoms/FocusedStatusBar';
import { juzForAyah } from '../../data/juzBoundaries';
import type {
  MainTabParamList,
  QuranStackParamList,
} from '../../navigation/types';
import { useSurahCatalog } from '../../services/quran/catalog';
import { useMushafReaderStore } from '../../store/mushafReaderStore';
import {
  ensureOfflineQuranIndex,
  scheduleOfflineQuranBootstrapIfNeeded,
  useOfflineQuranDownloadStore,
} from '../../store/offlineQuranDownloadStore';
import { useQuranProgressStore } from '../../store/quranProgressStore';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import { motion } from '../../theme/motion';
import { useThemePalette } from '../../theme/useThemePalette';
import { useLibrarySection } from './useLibrarySection';
import { sanctuary as ink, useHomeTheme } from '../home/homeTheme';
import { phase } from '../onboarding/journeyMotion';
import { ReadingWindow } from './components/ReadingWindow';
import {
  EmptySection,
  LibraryRow,
  LibraryTabs,
} from './components/QuranLibraryRows';
import { QuranSearch } from './components/QuranSearch';
import { quranLibrary, type ReadingRow } from './quranLibrary';

type Nav = NativeStackNavigationProp<QuranStackParamList, 'QuranHome'>;
type Library = ReturnType<typeof quranLibrary>;
type Entry = ReadingRow | 'empty';
// Reuse the native shells for the first viewport when the section changes.
// Rows have no local reading state. All content comes from the current item.
const keyFor = (entry: Entry, index: number) =>
  typeof entry === 'string' ? entry : index < 12 ? 'slot' + index : entry.key;
const sky = '#082432';

function enter(distance: number, duration: number, delay = 0) {
  return FadeInDown.duration(duration)
    .delay(delay)
    .withInitialValues({ transform: [{ translateY: distance }] })
    .easing(Easing.bezier(...motion.soft));
}

const DownloadStatus = memo(function DownloadStatusView() {
  const navigation = useNavigation<Nav>();
  const c = useHomeTheme();
  const job = useOfflineQuranDownloadStore(s => s.job);
  const percent = useOfflineQuranDownloadStore(s =>
    Math.min(100, Math.max(0, Math.round(s.progress01 * 100))),
  );
  const done = useOfflineQuranDownloadStore(s => s.surahsCompleted);
  if (done >= 114 || (job !== 'running' && job !== 'paused' && job !== 'error'))
    return null;
  const message =
    job === 'error'
      ? 'Check offline download'
      : job === 'paused'
      ? 'Offline download paused'
      : 'Preparing offline reading';
  return (
    <MotionPressable
      onPress={() =>
        navigation
          .getParent<NavigationProp<MainTabParamList>>()
          ?.navigate('ProfileTab', { screen: 'OfflineQuran' })
      }
      style={[s.info, { backgroundColor: c.soft }]}
    >
      <CloudDownload color={c.accent} size={18} />
      <Text style={[s.notice, { color: c.ink }]}>
        {message} · {percent}%
      </Text>
      <ChevronRight size={16} color={c.accent} />
    </MotionPressable>
  );
});

const StartReading = memo(function StartReadingView({
  library,
  scroll,
  open,
}: {
  library: Library;
  scroll: SharedValue<number>;
  open: (surah: number, ayah: number) => void;
}) {
  const { resume, surah, ayah } = library;
  const { width, fontScale } = useWindowDimensions();
  const reduced = useReducedMotion();
  const narrow = width < 366 || fontScale > 1.14;
  const artWidth = Math.min(212, Math.round(width * (narrow ? 0.44 : 0.49)));
  const fade = useAnimatedStyle(() => ({
    opacity: reduced ? 1 : 1 - phase(scroll.value, 46, 180),
    pointerEvents:
      !reduced && scroll.value > 145 ? ('none' as const) : ('auto' as const),
    transform: [
      {
        translateY: reduced
          ? 0
          : Math.max(0, Math.min(16, scroll.value * 0.11)),
      },
    ],
  }));
  const label = resume ? 'Continue reading' : 'Start reading';
  const detail = resume
    ? `Ayah ${ayah} of ${surah.numberOfAyahs}  ·  Para ${juzForAyah(
        surah.number,
        ayah,
      )}`
    : `${surah.numberOfAyahs} ayahs  ·  Para 1`;
  return (
    <View style={s.sky}>
      <View
        style={[
          s.scene,
          {
            minHeight: Math.max(220, (artWidth * 254) / 208 + 16),
            paddingRight: artWidth + 2,
          },
        ]}
      >
        <ReadingWindow width={artWidth} scroll={scroll} />
        <Animated.View style={fade}>
          <Animated.View entering={reduced ? undefined : enter(10, 510, 28)}>
            <View style={s.eyebrow}>
              <Bookmark
                size={15}
                color={ink.accent}
                fill={resume ? ink.accent : 'none'}
                strokeWidth={1.7}
              />
              <Text style={s.kicker} maxFontSizeMultiplier={1.3}>
                {resume ? 'Last Read' : 'Begin here'}
              </Text>
            </View>
            <Text
              style={[s.name, narrow && s.narrow]}
              numberOfLines={2}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.3}
            >
              {surah.englishName}
            </Text>
            <Text style={s.verse}>{detail}</Text>
            <MotionPressable
              accessibilityLabel={`${label}, ${surah.englishName}, ${detail}`}
              style={s.action}
              onPress={() => open(surah.number, ayah)}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={s.actionText}
                maxFontSizeMultiplier={1.3}
              >
                {resume ? 'Continue' : narrow ? 'Read' : 'Start reading'}
              </Text>
              <ArrowRight color={ink.paper} size={17} strokeWidth={2.2} />
            </MotionPressable>
          </Animated.View>
        </Animated.View>
      </View>
    </View>
  );
});

function Shortcuts({ library }: { library: Library }) {
  const c = useHomeTheme();
  const navigation = useNavigation<Nav>();
  const page = useMushafReaderStore(s => s.lastReadPage);
  const { surah, ayah } = library;
  const narrow = useWindowDimensions().width < 385;
  return (
    <View style={[s.shortcuts, { borderColor: c.line }]}>
      <MotionPressable
        accessibilityLabel={`Mushaf, read page by page, page ${page}`}
        style={s.shortcut}
        onPress={() => navigation.navigate('MushafReader', {})}
      >
        <View style={[s.icon, { backgroundColor: c.soft }]}>
          <BookOpen size={21} color={c.accent} strokeWidth={1.8} />
        </View>
        <View style={s.copy}>
          <Text style={[s.shortTitle, { color: c.ink }]}>Mushaf</Text>
          <Text style={[s.caption, { color: c.muted }]}>Page by Page</Text>
        </View>
        {!narrow && <ChevronRight size={16} color={c.muted} />}
      </MotionPressable>
      <View style={[s.divider, { backgroundColor: c.line }]} />
      <MotionPressable
        accessibilityLabel={`Tafseer, detailed explanation of ${surah.englishName}, ayah ${ayah}`}
        style={s.shortcut}
        onPress={() =>
          navigation.navigate('Tafsir', {
            surahNumber: surah.number,
            ayahNumber: ayah,
          })
        }
      >
        <View style={[s.icon, { backgroundColor: c.ivory }]}>
          <BookOpenText size={21} color={c.gold} strokeWidth={1.8} />
        </View>
        <View style={s.copy}>
          <Text style={[s.shortTitle, { color: c.ink }]}>Tafseer</Text>
          <Text style={[s.caption, { color: c.muted }]}>
            Detailed Explanation
          </Text>
        </View>
        {!narrow && <ChevronRight size={16} color={c.muted} />}
      </MotionPressable>
    </View>
  );
}

export function QuranHomeScreen() {
  const c = useHomeTheme();
  const { colors } = useThemePalette();
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [searching, setSearching] = useState(false);
  const searchProgress = useSharedValue(0);
  const [barHeight, setBarHeight] = useState(60);
  const barStyle = useAnimatedStyle(() => ({
    opacity: 1 - phase(searchProgress.value, 0, 0.55),
    transform: [{ translateX: reduced ? 0 : -10 * searchProgress.value }],
  }));
  const list = useRef<FlatList<Entry>>(null);
  const scroll = useSharedValue(0);
  const [tabHeight, setTabHeight] = useState(54);
  const headerEnd = useSharedValue(0);
  const offset = useSharedValue(0);
  const scrollTo = useCallback((y: number, animated: boolean) => {
    list.current?.scrollToOffset({ offset: y, animated });
  }, []);
  const { active, displayed, select, cover } = useLibrarySection(
    offset,
    headerEnd,
    scrollTo,
    reduced,
  );
  const [headerHeight, setHeaderHeight] = useState(0);
  const [viewport, setViewport] = useState(0);
  const { width, fontScale } = useWindowDimensions();
  useFocusEffect(
    useCallback(() => {
      const idle = requestIdleCallback(
        () => {
          ensureOfflineQuranIndex();
          scheduleOfflineQuranBootstrapIfNeeded();
        },
        { timeout: 1200 },
      );
      return () => cancelIdleCallback(idle);
    }, []),
  );
  const { data: catalog, isError, refetch } = useSurahCatalog();
  const last = useQuranProgressStore(s => s.lastRead);
  const recent = useQuranProgressStore(s => s.recentSurahs);
  const saved = useQuranProgressStore(s => s.bookmarks);
  const library = useMemo(
    () => quranLibrary(catalog, last, recent, saved),
    [catalog, last, recent, saved],
  );
  const data = useMemo<Entry[]>(() => {
    const rows = library.rows[displayed];
    return rows.length ? rows : ['empty'];
  }, [displayed, library]);
  const close = useCallback(() => {
    Keyboard.dismiss();
    setSearching(false);
  }, []);
  const open = useCallback(
    (surahNumber: number, ayahNumber: number) => {
      close();
      navigation.navigate('SurahReader', { surahNumber, ayahNumber });
    },
    [close, navigation],
  );
  const openIndex = useCallback(() => {
    close();
    navigation.navigate('SurahList', { initialTab: 'surah' });
  }, [close, navigation]);
  const toTop = useCallback(() => scrollTo(0, !reduced), [scrollTo, reduced]);
  const scrollTarget = useMemo(
    () => ({ current: { scrollToTop: toTop } }),
    [toTop],
  );
  useScrollToTop(scrollTarget);
  const onScroll = useAnimatedScrollHandler(e => {
    // Only the first screenful affects the illustrated header. Once it
    // has gone, don't keep updating its worklets on every list frame.
    const y = e.contentOffset.y;
    offset.value = Math.min(y, headerEnd.value + 1);
    scroll.value = Math.min(260, y);
  });
  const title = useAnimatedStyle(() => {
    if (reduced) return {};
    const t = phase(scroll.value, 0, 175);
    return { transform: [{ scale: 1 - 0.17 * t }] };
  });
  const quickReturn = useAnimatedStyle(() => {
    const t = reduced
      ? Number(scroll.value >= 190)
      : phase(scroll.value, 134, 214);
    return {
      opacity: t,
      pointerEvents: t > 0.92 ? ('auto' as const) : ('none' as const),
      transform: [{ translateY: reduced ? 0 : 8 * (1 - t) }],
    };
  });
  // Keep one selector above both datasets. A native sticky cell can disappear
  // for a frame when a long list jumps to the first row of a shorter one.
  const railPosition = useAnimatedStyle(() => ({
    opacity: headerEnd.value > 0 ? 1 : 0,
    transform: [{ translateY: Math.max(0, headerEnd.value - offset.value) }],
  }));
  const dissolve = useAnimatedStyle(() => ({
    opacity: cover.value,
    transform: [
      {
        translateY:
          cover.value === 0
            ? 0
            : tabHeight + Math.max(0, headerEnd.value - offset.value),
      },
    ],
  }));
  const render = useCallback(
    ({ item }: { item: Entry }) => {
      if (item === 'empty')
        return (
          <EmptySection active={displayed} reset={() => select('Surahs')} />
        );
      return <LibraryRow item={item} open={open} />;
    },
    [select, displayed, open],
  );

  const libraryHeader = useMemo(
    () => (
      <View style={{ paddingBottom: tabHeight }}>
        <View
          onLayout={e => {
            headerEnd.value = e.nativeEvent.layout.height;
            setHeaderHeight(e.nativeEvent.layout.height);
          }}
        >
          <StartReading library={library} scroll={scroll} open={open} />
          <View style={s.seam}>
            <View style={[s.paper, { backgroundColor: c.paper }]}>
              <Shortcuts library={library} />
              <DownloadStatus />
              {isError && (
                <MotionPressable
                  onPress={() => refetch()}
                  style={[s.info, { backgroundColor: c.soft }]}
                >
                  <RefreshCw size={16} color={c.accent} />
                  <Text style={[s.notice, { color: c.ink }]}>
                    Catalog offline. Tap to retry.
                  </Text>
                </MotionPressable>
              )}
            </View>
          </View>
        </View>
      </View>
    ),
    [tabHeight, headerEnd, library, scroll, open, c, isError, refetch],
  );
  return (
    <View
      style={[
        s.root,
        {
          backgroundColor: c.paper,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <FocusedStatusBar barStyle="light-content" />
      <View
        style={s.root}
        pointerEvents={searching ? 'none' : 'auto'}
        importantForAccessibility={searching ? 'no-hide-descendants' : 'auto'}
        accessibilityElementsHidden={searching}
      >
        <View style={[s.top, { paddingTop: insets.top + 4 }]}>
          <Animated.View
            style={[s.topRow, barStyle]}
            onLayout={e => setBarHeight(e.nativeEvent.layout.height)}
          >
            <MotionPressable
              accessibilityLabel="Quran, back to top"
              onPress={toTop}
            >
              <Animated.Text
                style={[s.title, title]}
                maxFontSizeMultiplier={1.3}
              >
                Quran
              </Animated.Text>
            </MotionPressable>
            {library.resume && width > 375 && fontScale <= 1.15 && (
              <Animated.View style={[s.returnWrap, quickReturn]}>
                <MotionPressable
                  accessibilityLabel={`Continue ${library.surah.englishName}, ayah ${library.ayah}`}
                  style={s.returnLink}
                  onPress={() => open(library.surah.number, library.ayah)}
                >
                  <Bookmark color={ink.accent} fill={ink.accent} size={13} />
                  <Text style={s.kicker}>
                    {library.surah.number}:{library.ayah}
                  </Text>
                </MotionPressable>
              </Animated.View>
            )}
          </Animated.View>
        </View>
        <View style={s.root}>
          <Animated.FlatList<Entry>
            ref={list}
            pointerEvents={active === displayed ? 'auto' : 'none'}
            data={data}
            keyExtractor={keyFor}
            renderItem={render}
            showsVerticalScrollIndicator={false}
            scrollEventThrottle={16}
            onScroll={onScroll}
            removeClippedSubviews={false}
            initialNumToRender={10}
            maxToRenderPerBatch={10}
            windowSize={5}
            updateCellsBatchingPeriod={24}
            onLayout={e => setViewport(e.nativeEvent.layout.height)}
            contentContainerStyle={[
              s.content,
              { minHeight: viewport + headerHeight },
            ]}
            ListHeaderComponent={libraryHeader}
          />
          <Animated.View style={[s.pinned, railPosition]}>
            <LibraryTabs
              active={active}
              select={select}
              measure={setTabHeight}
            />
          </Animated.View>
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: c.paper },
              dissolve,
            ]}
          />
        </View>
      </View>
      <View
        pointerEvents="none"
        style={[
          s.dockFade,
          {
            backgroundImage: `linear-gradient(to bottom, ${c.paper}00, ${colors.surface})`,
          },
        ]}
      />
      <QuranSearch
        active={searching}
        setActive={setSearching}
        progress={searchProgress}
        headerHeight={insets.top + 4 + barHeight}
        inset={insets.top}
        search={library.search}
        open={open}
        openIndex={openIndex}
      />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  pinned: { position: 'absolute', left: 0, right: 0, top: 0 },
  top: { backgroundColor: sky },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    maxWidth: 660,
    alignSelf: 'center',
    width: '100%',
    paddingHorizontal: 20,
    minHeight: 60,
  },
  title: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    fontSize: 34,
    color: ink.ink,
    includeFontPadding: false,
    transformOrigin: 'left center',
    minHeight: 44,
  },
  returnWrap: { flex: 1, paddingLeft: 6, alignItems: 'flex-start' },
  returnLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 7,
  },
  sky: {
    backgroundColor: ink.paper,
    backgroundImage:
      'linear-gradient(to bottom, #082432, #0A343A 52%, #052629 84%)',
  },
  scene: {
    maxWidth: 660,
    width: '100%',
    alignSelf: 'center',
    paddingLeft: 20,
    justifyContent: 'center',
    paddingTop: 18,
    paddingBottom: 29,
    overflow: 'hidden',
  },
  eyebrow: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    marginBottom: 8,
  },
  kicker: {
    ...getFontConfig(fontFamilies.body, '600'),
    fontSize: 14,
    color: ink.accent,
  },
  name: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    fontSize: 36,
    includeFontPadding: false,
    color: ink.ink,
    letterSpacing: -0.6,
    lineHeight: 44,
  },
  narrow: { fontSize: 30, lineHeight: 38 },
  verse: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 13,
    lineHeight: 20,
    color: '#D2E4DC',
    marginTop: 3,
  },
  action: {
    marginTop: 20,
    minHeight: 46,
    alignSelf: 'flex-start',
    borderRadius: 25,
    backgroundColor: ink.accent,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  actionText: {
    ...getFontConfig(fontFamilies.body, '700'),
    fontSize: 14,
    flexShrink: 1,
    color: ink.paper,
  },
  seam: { backgroundColor: ink.paper, marginTop: -1 },
  paper: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
  },
  shortcuts: {
    flexDirection: 'row',
    paddingTop: 8,
    paddingBottom: 5,
    alignItems: 'center',
    alignSelf: 'center',
    maxWidth: 620,
    width: '100%',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  shortcut: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 76,
    paddingVertical: 10,
  },
  icon: {
    height: 42,
    width: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1, gap: 3 },
  shortTitle: {
    ...getFontConfig(fontFamilies.headline, '800'),
    fontSize: 16,
    color: ink.ink,
  },
  caption: { ...getFontConfig(fontFamilies.body, '500'), fontSize: 12 },
  divider: { width: 1, height: 34, marginHorizontal: 15 },
  info: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    minHeight: 46,
    paddingHorizontal: 12,
    borderRadius: 14,
    marginTop: 8,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 620,
  },
  notice: { ...getFontConfig(fontFamilies.body, '600'), fontSize: 13, flex: 1 },
  dockFade: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 28 },
  content: { paddingBottom: 86 },
});

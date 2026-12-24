import { motion } from '../../theme/motion';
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
import { GestureDetector } from 'react-native-gesture-handler';
import {
  useFocusEffect,
  useNavigation,
  useScrollToTop,
  type NavigationProp,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Animated, {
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
import { useAfterFirstFrame } from '../../hooks/useAfterFirstFrame';
import { useSurahCatalog } from '../../services/quran/catalog';
import { useMushafReaderStore } from '../../store/mushafReaderStore';
import {
  ensureOfflineQuranIndex,
  scheduleOfflineQuranBootstrapIfNeeded,
  useOfflineQuranDownloadStore,
} from '../../store/offlineQuranDownloadStore';
import { useQuranProgressStore } from '../../store/quranProgressStore';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import {
  hero,
  TabTitle,
  HeroCopy,
  tabArtWidth,
  tabNameSize,
  tabSceneSize,
} from '../../components/organisms/TabHero';
import { useThemePalette } from '../../theme/useThemePalette';
import { useLibrarySection } from './useLibrarySection';
import { sanctuary as ink, useHomeTheme } from '../home/homeTheme';
import { phase } from '../onboarding/journeyMotion';
import { ReadingWindow } from './components/ReadingWindow';
import {
  EmptySection,
  LibraryRow,
  LibraryTabs,
  PeekRows,
} from './components/QuranLibraryRows';
import { useLibrarySwipe } from './useLibrarySwipe';
import { QuranSearch } from './components/QuranSearch';
import { quranLibrary, type ReadingRow } from './quranLibrary';

type Nav = NativeStackNavigationProp<QuranStackParamList, 'QuranHome'>;
type Library = ReturnType<typeof quranLibrary>;
type Entry = ReadingRow | 'empty';
// Reuse the native shells for the first viewport when the section changes.
// Rows have no local reading state. All content comes from the current item.
const keyFor = (entry: Entry, index: number) =>
  typeof entry === 'string' ? entry : index < 12 ? 'slot' + index : entry.key;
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
  const { solar } = useThemePalette();
  const { resume, surah, ayah } = library;
  const { width, fontScale } = useWindowDimensions();
  const narrow = width < 366 || fontScale > 1.14;
  const artWidth = tabArtWidth(width, narrow);
  const nameBase = narrow ? 30 : 36;
  const nameSize = tabNameSize(
    surah.englishName,
    width,
    fontScale,
    artWidth,
    narrow,
  );
  const label = resume ? 'Continue reading' : 'Start reading';
  const detail = resume
    ? `Ayah ${ayah} of ${surah.numberOfAyahs}  ·  Para ${juzForAyah(
        surah.number,
        ayah,
      )}`
    : `${surah.numberOfAyahs} ayahs  ·  Para 1`;
  return (
    <View style={[hero.sky, solar?.header]}>
      <View style={[hero.scene, tabSceneSize(artWidth)]}>
        <ReadingWindow width={artWidth} scroll={scroll} />
        <HeroCopy scroll={scroll}>
          <View style={hero.eyebrow}>
            <Bookmark
              size={15}
              color={ink.accent}
              fill={resume ? ink.accent : 'none'}
              strokeWidth={1.7}
            />
            <Text style={hero.kicker} maxFontSizeMultiplier={1.3}>
              {resume ? 'Last Read' : 'Begin here'}
            </Text>
          </View>
          <Text
            style={[
              hero.name,
              narrow && hero.narrow,
              nameSize < nameBase && {
                fontSize: nameSize,
                lineHeight: Math.round(nameSize * 1.22),
              },
            ]}
            // Two lines let Android split names like Aal-i-Imraan mid-word.
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
            maxFontSizeMultiplier={1.3}
          >
            {surah.englishName}
          </Text>
          <Text style={hero.verse}>{detail}</Text>
          <MotionPressable
            accessibilityLabel={`${label}, ${surah.englishName}, ${detail}`}
            style={hero.action}
            onPress={() => open(surah.number, ayah)}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={hero.actionText}
              maxFontSizeMultiplier={1.3}
            >
              {resume ? 'Continue' : narrow ? 'Read' : 'Start reading'}
            </Text>
            <ArrowRight color={ink.paper} size={17} strokeWidth={2.2} />
          </MotionPressable>
        </HeroCopy>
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
        <View style={s.icon}>
          <BookOpen size={21} color={c.accent} strokeWidth={1.8} />
        </View>
        <View style={s.copy}>
          <Text style={[s.shortTitle, { color: c.ink }]}>Mushaf</Text>
          <Text style={[s.caption, { color: c.muted }]}>Page {page}</Text>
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
        <View style={s.icon}>
          <BookOpenText size={21} color={c.gold} strokeWidth={1.8} />
        </View>
        <View style={s.copy}>
          <Text style={[s.shortTitle, { color: c.ink }]}>Tafseer</Text>
          <Text style={[s.caption, { color: c.muted }]} numberOfLines={1}>
            Ayah {surah.number}:{ayah}
          </Text>
        </View>
        {!narrow && <ChevronRight size={16} color={c.muted} />}
      </MotionPressable>
    </View>
  );
}

export function QuranHomeScreen() {
  const c = useHomeTheme();
  const { colors, solar } = useThemePalette();
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const ready = useAfterFirstFrame();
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
  const drag = useSharedValue(0);
  const epoch = useSharedValue(0);
  const railHeight = useSharedValue(54);
  const interrupt = useRef(() => {});
  const onSelect = useCallback(() => interrupt.current(), []);
  const { active, displayed, select, cover, jump } = useLibrarySection(
    offset,
    headerEnd,
    scrollTo,
    reduced,
    onSelect,
  );
  const [headerHeight, setHeaderHeight] = useState(0);
  const [viewport, setViewport] = useState(0);
  const { width, fontScale } = useWindowDimensions();
  const swipe = useLibrarySwipe({
    active,
    displayed,
    jump,
    select,
    drag,
    epoch,
    headerEnd,
    offset,
    railHeight,
    pageWidth: width - insets.left - insets.right,
    reduced,
    enabled: ready && !searching,
  });
  interrupt.current = swipe.interrupt;
  const measureRail = useCallback(
    (height: number) => {
      railHeight.value = height;
      setTabHeight(height);
    },
    [railHeight],
  );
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
      if (searching) close();
      navigation.navigate('SurahReader', { surahNumber, ayahNumber });
    },
    [close, navigation, searching],
  );
  const { params } = useRoute<RouteProp<QuranStackParamList, 'QuranHome'>>();
  // Consume the Profile shortcut once. Later tab visits keep the reader's section.
  useFocusEffect(
    useCallback(() => {
      if (!params?.openBookmarks) return;
      close();
      interrupt.current();
      jump('Saved');
      scrollTo(0, false);
      navigation.setParams({ openBookmarks: false });
    }, [params?.openBookmarks, close, jump, scrollTo, navigation]),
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
  const { slide } = swipe;
  const render = useCallback(
    ({ item }: { item: Entry }) => (
      <Animated.View style={slide}>
        {item === 'empty' ? (
          <EmptySection active={displayed} reset={() => select('Surahs')} />
        ) : (
          <LibraryRow item={item} open={open} />
        )}
      </Animated.View>
    ),
    [select, displayed, open, slide],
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
          <View style={hero.seam}>
            <View style={[hero.paper, { backgroundColor: c.paper }]}>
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
    <Animated.View
      style={[
        s.root,
        solar?.fadePaper && !reduced && motion.paper,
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
        <View
          style={[
            hero.top,
            solar && { backgroundColor: solar.sky },
            { paddingTop: insets.top + 4 },
          ]}
        >
          <Animated.View
            style={[hero.topRow, barStyle]}
            onLayout={e => setBarHeight(e.nativeEvent.layout.height)}
          >
            <TabTitle name="Quran" scroll={scroll} toTop={toTop} />
            {library.resume && width > 375 && fontScale <= 1.15 && (
              <Animated.View style={[s.returnWrap, quickReturn]}>
                <MotionPressable
                  accessibilityLabel={`Continue ${library.surah.englishName}, ayah ${library.ayah}`}
                  style={s.returnLink}
                  onPress={() => open(library.surah.number, library.ayah)}
                >
                  <Bookmark color={ink.accent} fill={ink.accent} size={13} />
                  <Text style={hero.kicker}>
                    {library.surah.number}:{library.ayah}
                  </Text>
                </MotionPressable>
              </Animated.View>
            )}
          </Animated.View>
        </View>
        <GestureDetector gesture={swipe.pan}>
          <View style={[s.root, s.clip]}>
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
              initialNumToRender={5}
              maxToRenderPerBatch={4}
              windowSize={3}
              updateCellsBatchingPeriod={48}
              onLayout={e => setViewport(e.nativeEvent.layout.height)}
              contentContainerStyle={[
                s.content,
                { minHeight: viewport + headerHeight },
              ]}
              ListHeaderComponent={libraryHeader}
            />
            <Animated.View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, swipe.peekFrame]}
            >
              {ready && swipe.previous && (
                <Animated.View style={[s.peek, swipe.before]}>
                  <PeekRows
                    section={swipe.previous}
                    rows={library.rows[swipe.previous]}
                  />
                </Animated.View>
              )}
              {ready && swipe.next && (
                <Animated.View style={[s.peek, swipe.after]}>
                  <PeekRows
                    section={swipe.next}
                    rows={library.rows[swipe.next]}
                  />
                </Animated.View>
              )}
            </Animated.View>
            <Animated.View style={[s.pinned, railPosition]}>
              <LibraryTabs
                active={swipe.highlight}
                position={swipe.position}
                select={swipe.go}
                measure={measureRail}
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
        </GestureDetector>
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
    </Animated.View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1 },
  pinned: { position: 'absolute', left: 0, right: 0, top: 0 },
  clip: { overflow: 'hidden' },
  peek: { position: 'absolute', left: 0, right: 0, top: 0 },
  returnWrap: { flex: 1, paddingLeft: 6, alignItems: 'flex-start' },
  returnLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 7,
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

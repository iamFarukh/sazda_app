import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  View,
  type FlatListProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useQuery } from '@tanstack/react-query';
import {
  useFocusEffect,
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Languages,
  RefreshCw,
} from 'lucide-react-native';
import type { QuranStackParamList } from '../../navigation/types';
import { FocusedStatusBar } from '../../components/atoms/FocusedStatusBar';
import { MotionPressable } from '../../components/atoms/MotionPressable';
import {
  editionNames,
  TranslationOptionsSheet,
} from './components/TranslationControl';
import { useReadingText } from './useReadingText';
import { ReadingState } from './components/ReadingFrame';
import {
  fetchRecitationUrls,
  type AyahReaderRow,
  type QuranTranslation,
} from '../../services/quranApi';
import { getSurahReaderColors } from '../../services/quran/surahReaderAppearance';
import { useSurahCatalog } from '../../services/quran/catalog';
import { useQuranAudioStore } from '../../store/quranAudioStore';
import { useQuranProgressStore } from '../../store/quranProgressStore';
import { useThemePalette } from '../../theme/useThemePalette';
import { getFontConfig, fontFamilies } from '../../theme/typography';
import { motion } from '../../theme/motion';
import { juzForAyah } from '../../data/juzBoundaries';
import { sanctuary as night } from '../home/homeTheme';
import { ReaderAudioPlayerSheet } from './components/ReaderAudioPlayerSheet';
import { ReaderSheet } from './components/ReaderSheet';
import { ReaderVerse } from './components/ReaderVerse';
import { SurahOpening, readerSky } from './components/SurahOpening';

type Nav = NativeStackNavigationProp<QuranStackParamList, 'SurahReader'>;
type R = RouteProp<QuranStackParamList, 'SurahReader'>;
type Panel = 'jump' | 'appearance' | 'language';
const viewability = {
  viewAreaCoveragePercentThreshold: 18,
  minimumViewTime: 110,
  waitForInteraction: true,
};
const anchor = { minIndexForVisible: 0 };
const keyFor = (row: AyahReaderRow) => String(row.numberInSurah);
const tint = {
  transitionProperty: 'backgroundColor',
  transitionDuration: 190,
} as const;

export function SurahReaderScreen() {
  const { surahNumber, ayahNumber = 1 } = useRoute<R>().params;
  return (
    <Reader
      key={`${surahNumber}:${ayahNumber}`}
      surahNumber={surahNumber}
      ayahNumber={ayahNumber}
    />
  );
}

const Toolbar = memo(function ToolbarView({
  title,
  surah,
  current,
  total,
  translationLanguage,
  onPanel,
}: {
  title: string;
  surah: number;
  current: number;
  total: number;
  translationLanguage: QuranTranslation;
  onPanel: (panel: Panel) => void;
}) {
  const nav = useNavigation<Nav>();
  const reduced = useReducedMotion();
  const translation = useQuranProgressStore(st => st.showTranslation);
  return (
    <View style={s.toolbar}>
      <MotionPressable
        accessibilityLabel="Back"
        onPress={() => nav.goBack()}
        style={s.hit}
      >
        <ArrowLeft size={23} color={night.ink} />
      </MotionPressable>
      <MotionPressable
        style={s.identity}
        accessibilityLabel={`${title}, ayah ${current} of ${total}, Para ${juzForAyah(
          surah,
          current,
        )}. Go to ayah`}
        onPress={() => onPanel('jump')}
      >
        <View style={s.nameRow}>
          <Text
            style={s.name}
            numberOfLines={1}
            adjustsFontSizeToFit
            maxFontSizeMultiplier={1.3}
          >
            {title}
          </Text>
          <ChevronDown size={16} color={night.accent} />
        </View>
        <Text
          style={s.metadata}
          numberOfLines={1}
          adjustsFontSizeToFit
          maxFontSizeMultiplier={1.4}
        >
          Ayah {current} of {total} ·{' '}
          {translation && translationLanguage === 'ur-Deva'
            ? 'Draft'
            : `Para ${juzForAyah(surah, current)}`}
        </Text>
      </MotionPressable>
      <MotionPressable
        style={s.hit}
        accessibilityLabel={
          translation
            ? `Translation, ${editionNames[translationLanguage]}. Change language`
            : 'Choose translation'
        }
        onPress={() => onPanel('language')}
      >
        <Animated.View
          style={[
            s.toggle,
            !reduced && tint,
            translation ? s.translationOn : s.translationOff,
          ]}
        >
          <Languages
            size={21}
            color={translation ? night.accent : night.ink}
            strokeWidth={1.75}
          />
        </Animated.View>
      </MotionPressable>
      <MotionPressable
        style={s.hit}
        onPress={() => onPanel('appearance')}
        accessibilityLabel="Reader appearance"
      >
        <Text style={s.aa} maxFontSizeMultiplier={1.2}>
          Aa
        </Text>
      </MotionPressable>
    </View>
  );
});

function useReaderData(
  surahNumber: number,
  translationLanguage: QuranTranslation,
  show: boolean,
) {
  const { text, translations, waiting, failed, retryTranslation } =
    useReadingText(surahNumber, show ? translationLanguage : null);
  const data = text.data;
  const needsAudio = useMemo(
    () => !!data?.ayahs.some(a => !a.audioUrl),
    [data],
  );
  const audio = useQuery({
    queryKey: ['quran', 'recitation', surahNumber],
    queryFn: () => fetchRecitationUrls(surahNumber),
    enabled: needsAudio,
    retry: false,
    staleTime: 1000 * 60 * 60,
  });
  const urls = audio.data;
  const rows = useMemo(() => {
    if (!data) return [];
    return data.ayahs.map(a => ({
      ...a,
      translation: translations?.[a.numberInSurah],
      audioUrl: a.audioUrl ?? urls?.[a.numberInSurah],
    }));
  }, [data, translations, urls]);
  const retryAudio = audio.refetch;
  const play = useCallback(
    (item: AyahReaderRow) => {
      if (!item.audioUrl) {
        retryAudio();
        return;
      }
      if (!data) return;
      const queue = rows.flatMap(a =>
        a.audioUrl
          ? [
              {
                surahNumber,
                surahEnglishName: data.surah.englishName,
                ayahNumber: a.numberInSurah,
                arabic: a.arabic,
                translation: a.translation,
                audioUrl: a.audioUrl,
              },
            ]
          : [],
      );
      const target = queue.find(a => a.ayahNumber === item.numberInSurah);
      if (target) useQuranAudioStore.getState().playAyah(target, queue);
    },
    [data, retryAudio, rows, surahNumber],
  );
  return {
    text,
    rows,
    play,
    waiting,
    failed,
    retryTranslation,
    fetching: audio.isFetching,
  };
}

function Reader({
  surahNumber,
  ayahNumber,
}: {
  surahNumber: number;
  ayahNumber: number;
}) {
  const nav = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { scheme, solar } = useThemePalette();
  const theme = useQuranProgressStore(st => st.surahReaderTheme);
  const c = theme
    ? getSurahReaderColors(theme)
    : solar?.reader ?? getSurahReaderColors(scheme);
  const scale = useQuranProgressStore(st => st.surahReaderFontScale);
  const setScale = useQuranProgressStore(st => st.setSurahReaderFontScale);
  const translation = useQuranProgressStore(st => st.showTranslation);
  const translationLanguage = useQuranProgressStore(
    st => st.translationLanguage,
  );
  const { data: catalog } = useSurahCatalog();
  const { text, rows, play, fetching, waiting, failed, retryTranslation } =
    useReaderData(surahNumber, translationLanguage, translation);
  const surah = text.data?.surah ?? catalog[surahNumber - 1];
  const total = surah.numberOfAyahs;
  const [start, setStart] = useState(() =>
    Math.min(total, Math.max(1, ayahNumber)),
  );
  const [current, setCurrent] = useState(start);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [height, setHeight] = useState(0);
  const list = useRef<FlatList<AyahReaderRow>>(null);
  const scroll = useSharedValue(0);
  const debounce = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const endReached = useSharedValue(false);
  const lastVisible = useRef(start);
  const updatePosition = useCallback(
    (n: number) => {
      if (!nav.isFocused()) return;
      setCurrent(n);
      clearTimeout(debounce.current);
      debounce.current = setTimeout(() => {
        if (!nav.isFocused()) return;
        const state = useQuranProgressStore.getState();
        state.setLastRead(surahNumber, n);
        state.recordAyahEngagement(surahNumber, n);
      }, 420);
    },
    [nav, surahNumber],
  );
  const atEnd = useRef(false);
  const handleBoundary = useCallback(
    (end: boolean) => {
      atEnd.current = end;
      updatePosition(end ? total : lastVisible.current);
    },
    [total, updatePosition],
  );
  const onScroll = useAnimatedScrollHandler(e => {
    const limit = e.contentSize.height - e.layoutMeasurement.height;
    const end = limit > 1 && e.contentOffset.y >= limit - 1;
    if (end !== endReached.value) {
      endReached.value = end;
      scheduleOnRN(handleBoundary, end);
    }
    scroll.value = Math.max(0, Math.min(130, e.contentOffset.y));
  });
  const visible = useMemo(
    () => rows.filter(a => a.numberInSurah >= start),
    [rows, start],
  );
  const first = visible[0]?.numberInSurah;
  const jump = useCallback(
    (n: number) => {
      clearTimeout(debounce.current);
      atEnd.current = false;
      lastVisible.current = n;
      endReached.value = false;
      if (n === start) {
        list.current?.scrollToOffset({ offset: 0, animated: !reduced });
        if (first && nav.isFocused())
          useQuranProgressStore.getState().setLastRead(surahNumber, n);
      } else {
        scroll.value = 0;
        setStart(n);
      }
      setCurrent(n);
    },
    [start, scroll, reduced, first, nav, surahNumber, endReached],
  );
  useEffect(() => {
    clearTimeout(debounce.current);
    if (!first || !nav.isFocused()) return;
    // Keep the library stable underneath the native crossfade. A local
    // query may finish before navigation, or long after the transition.
    const remember = () => {
      clearTimeout(debounce.current);
      if (nav.isFocused())
        useQuranProgressStore.getState().setLastRead(surahNumber, first);
    };
    const unsubscribe = nav.addListener('transitionEnd', e => {
      if (!e.data.closing) remember();
      unsubscribe();
    });
    debounce.current = setTimeout(() => {
      unsubscribe();
      remember();
    }, 350);
    return unsubscribe;
  }, [first, nav, surahNumber]);
  useFocusEffect(
    useCallback(
      () => () => {
        clearTimeout(debounce.current);
        useQuranAudioStore.getState().stop();
      },
      [],
    ),
  );
  const onViewableItemsChanged = useCallback<
    NonNullable<FlatListProps<AyahReaderRow>['onViewableItemsChanged']>
  >(
    ({ viewableItems }) => {
      const n = viewableItems.find(v => v.isViewable)?.item.numberInSurah;
      if (!n) return;
      lastVisible.current = n;
      if (!atEnd.current) updatePosition(n);
    },
    [updatePosition],
  );

  // Preview zoom using one transform. Reflow the Arabic and translation only
  // once when the fingers lift, keeping the visible row anchored.
  const zoom = useSharedValue(1);
  const focusY = useSharedValue(0);
  const preview = useAnimatedStyle(() => ({
    transform: [
      { translateY: focusY.value * (1 - zoom.value) },
      { scale: zoom.value },
    ],
  }));
  const pinch = useMemo(
    () =>
      Gesture.Pinch()
        .onStart(e => {
          focusY.value = e.focalY - height / 2;
        })
        .onUpdate(e => {
          zoom.value = Math.max(0.85, Math.min(1.6, scale * e.scale)) / scale;
        })
        .onFinalize((_, ok) => {
          if (ok)
            scheduleOnRN(setScale, Math.round(scale * zoom.value * 100) / 100);
          zoom.value = reduced
            ? 1
            : withTiming(1, {
                duration: 150,
                easing: Easing.bezier(...motion.soft),
              });
        }),
    [zoom, focusY, height, scale, setScale, reduced],
  );

  const active = useQuranAudioStore(st =>
    st.audioUrl && st.currentSurahNumber === surahNumber
      ? st.currentAyahNumber
      : null,
  );
  // A manual jump wins over the player's automatic following.
  const goTo = useCallback(
    (n: number) => {
      if (active) useQuranAudioStore.getState().stop();
      jump(n);
    },
    [active, jump],
  );
  const playing = useQuranAudioStore(st => st.isPlaying);
  const loading = useQuranAudioStore(st => st.isLoading);
  const tafsir = useCallback(
    (n: number) => nav.navigate('Tafsir', { surahNumber, ayahNumber: n }),
    [nav, surahNumber],
  );
  const render = useCallback(
    ({ item }: { item: AyahReaderRow }) => (
      <ReaderVerse
        item={item}
        surah={surahNumber}
        colors={c}
        scale={scale}
        translation={translation}
        translationLanguage={translationLanguage}
        fetching={fetching}
        playback={
          active !== item.numberInSurah
            ? null
            : loading
            ? 'loading'
            : playing
            ? 'playing'
            : 'paused'
        }
        play={play}
        tafsir={tafsir}
      />
    ),
    [
      surahNumber,
      c,
      scale,
      translation,
      translationLanguage,
      fetching,
      active,
      loading,
      playing,
      play,
      tafsir,
    ],
  );
  useEffect(() => {
    if (!active) return;
    const index = visible.findIndex(a => a.numberInSurah === active);
    if (index < 0) {
      jump(active);
      return;
    }
    const frame = requestAnimationFrame(() =>
      list.current?.scrollToIndex({
        index,
        animated: !reduced,
        viewPosition: 0,
      }),
    );
    return () => cancelAnimationFrame(frame);
  }, [active, visible, jump, reduced]);
  const earlier = Math.max(1, start - 10);
  const next = catalog[surahNumber];
  const header = useMemo(
    () => (
      <>
        {start === 1 ? (
          <SurahOpening surah={surah} scroll={scroll} paper={c.paper} />
        ) : (
          <MotionPressable
            style={s.earlier}
            onPress={() => goTo(earlier)}
            accessibilityLabel={`Show earlier ayahs ${earlier} to ${start - 1}`}
          >
            <ChevronUp size={17} color={c.accent} />
            <Text style={[s.link, { color: c.accent }]}>
              Earlier ayahs · {earlier}
              {earlier < start - 1 ? ` to ${start - 1}` : ''}
            </Text>
          </MotionPressable>
        )}
        {translation && translationLanguage === 'ur-Deva' && (
          <Text style={[s.translationNote, { color: c.gold }]}>
            Kanzul Iman · Automatic script conversion. Check the Urdu original.
          </Text>
        )}
        {waiting || failed ? (
          <View style={s.translationNote}>
            <ReadingState
              colors={c}
              label={
                translationLanguage === 'hi'
                  ? 'Hindi translation'
                  : 'English translation'
              }
              retry={failed ? retryTranslation : undefined}
            />
          </View>
        ) : null}
      </>
    ),
    [
      start,
      surah,
      scroll,
      c,
      earlier,
      goTo,
      translationLanguage,
      translation,
      waiting,
      failed,
      retryTranslation,
    ],
  );
  const footer = useMemo(
    () =>
      next ? (
        <MotionPressable
          style={[s.next, { backgroundColor: c.soft }]}
          onPress={() =>
            nav.replace('SurahReader', {
              surahNumber: next.number,
              ayahNumber: 1,
            })
          }
          accessibilityLabel={`Next surah, ${next.englishName}`}
        >
          <View style={s.flex}>
            <Text style={[s.link, { color: c.muted }]}>Next surah</Text>
            <Text style={[s.nextName, { color: c.ink }]}>
              {next.englishName}
            </Text>
          </View>
          <ArrowRight size={22} color={c.accent} />
        </MotionPressable>
      ) : (
        <View style={s.earlier}>
          <Text style={[s.link, { color: c.muted }]}>
            End of {surah.englishName}
          </Text>
        </View>
      ),
    [next, nav, c, surah.englishName],
  );

  return (
    <View
      style={[
        s.safe,
        {
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <FocusedStatusBar barStyle="light-content" />
      <Toolbar
        title={surah.englishName}
        current={current}
        total={total}
        surah={surahNumber}
        translationLanguage={translationLanguage}
        onPanel={setPanel}
      />
      <View
        style={[s.page, { backgroundColor: c.paper }]}
        onLayout={e => setHeight(e.nativeEvent.layout.height)}
      >
        <GestureDetector gesture={pinch}>
          <Animated.View key={start} style={[s.flex, preview]}>
            <Animated.FlatList<AyahReaderRow>
              ref={list}
              data={visible}
              keyExtractor={keyFor}
              renderItem={render}
              CellRendererComponentStyle={s.verseCell}
              ListHeaderComponent={header}
              ListEmptyComponent={
                text.isError ? (
                  <View style={s.problem}>
                    <Text style={[s.nextName, { color: c.ink }]}>
                      Couldn’t load this surah
                    </Text>
                    <MotionPressable
                      style={[s.retry, { backgroundColor: c.soft }]}
                      onPress={() => text.refetch()}
                    >
                      <RefreshCw color={c.accent} size={18} />
                      <Text style={[s.link, { color: c.accent }]}>
                        Try again
                      </Text>
                    </MotionPressable>
                  </View>
                ) : (
                  <View style={s.translationNote}>
                    <ReadingState colors={c} label="ayahs" />
                  </View>
                )
              }
              ListFooterComponent={rows.length ? footer : undefined}
              contentContainerStyle={active ? s.listAudio : s.list}
              maintainVisibleContentPosition={anchor}
              onScroll={onScroll}
              scrollEventThrottle={16}
              showsVerticalScrollIndicator={false}
              initialNumToRender={2}
              maxToRenderPerBatch={3}
              windowSize={3}
              removeClippedSubviews={false}
              updateCellsBatchingPeriod={55}
              onViewableItemsChanged={onViewableItemsChanged}
              viewabilityConfig={viewability}
              onScrollToIndexFailed={({ index }) => {
                const target = visible[index];
                if (target) jump(target.numberInSurah);
              }}
            />
          </Animated.View>
        </GestureDetector>
        <ReaderAudioPlayerSheet containerHeight={height} />
      </View>
      {panel === 'language' ? (
        <TranslationOptionsSheet
          colors={c}
          visible={translation}
          setVisible={useQuranProgressStore.getState().setShowTranslation}
          close={() => setPanel(null)}
        />
      ) : (
        panel && (
          <ReaderSheet
            page={panel}
            current={current}
            count={total}
            colors={c}
            jump={goTo}
            close={() => setPanel(null)}
          />
        )
      )}
    </View>
  );
}

const s = StyleSheet.create({
  // Text is measured at its final size before the cell finishes expanding.
  // Clip at the animated edge so it never paints over the next ayah.
  verseCell: { overflow: 'hidden' },
  safe: { flex: 1, backgroundColor: readerSky },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    alignSelf: 'center',
    maxWidth: 684,
    minHeight: 66,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  hit: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identity: {
    flex: 1,
    minHeight: 48,
    justifyContent: 'center',
    paddingLeft: 6,
    paddingRight: 8,
  },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  name: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    fontSize: 24,
    lineHeight: 31,
    includeFontPadding: false,
    color: night.ink,
    flexShrink: 1,
  },
  metadata: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 12,
    color: night.muted,
    fontVariant: ['tabular-nums'],
  },
  translationOn: { backgroundColor: night.soft },
  translationOff: { backgroundColor: 'transparent' },
  toggle: {
    height: 40,
    width: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  aa: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    includeFontPadding: false,
    fontSize: 25,
    color: night.ink,
  },
  flex: { flex: 1 },
  page: { flex: 1, overflow: 'hidden' },
  list: { paddingBottom: 26 },
  listAudio: { paddingBottom: 104 },
  earlier: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    gap: 6,
  },
  link: { ...getFontConfig(fontFamilies.body, '600'), fontSize: 14 },
  translationNote: { paddingHorizontal: 22, paddingVertical: 10 },
  problem: { padding: 32, alignItems: 'center', gap: 18 },
  retry: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: 25,
    paddingHorizontal: 20,
  },
  next: {
    alignSelf: 'center',
    width: '90%',
    maxWidth: 640,
    marginTop: 15,
    borderRadius: 23,
    paddingVertical: 16,
    paddingHorizontal: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  nextName: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    fontSize: 24,
    includeFontPadding: false,
  },
});

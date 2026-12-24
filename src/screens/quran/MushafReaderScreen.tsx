import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { QuranStackParamList } from '../../navigation/types';
import {
  findPageForAyah,
  getPageStart,
  MUSHAF_TOTAL_PAGES,
} from '../../services/mushaf/mushafPageMap';
import { juzForMushafPage } from '../../services/mushaf/mushafJuz';
import { getSurahReaderColors } from '../../services/quran/surahReaderAppearance';
import { useMushafReaderStore } from '../../store/mushafReaderStore';
import { useThemePalette } from '../../theme/useThemePalette';
import { ReadingFrame, TranslationSwitch } from './components/ReadingFrame';
import { MushafPageSlide } from './mushaf/MushafPageSlide';

type Nav = NativeStackNavigationProp<QuranStackParamList, 'MushafReader'>;
type Route = RouteProp<QuranStackParamList, 'MushafReader'>;
const pages = Array.from({ length: MUSHAF_TOTAL_PAGES }, (_, i) => i + 1);

function openingPage(params: Route['params']) {
  const { initialPage, surahNumber, ayahNumber } = params ?? {};
  if (
    initialPage &&
    Number.isInteger(initialPage) &&
    initialPage >= 1 &&
    initialPage <= pages.length
  )
    return initialPage;
  if (surahNumber && surahNumber >= 1 && surahNumber <= 114)
    return findPageForAyah(surahNumber, ayahNumber ?? 1);
  return useMushafReaderStore.getState().lastReadPage;
}

export function MushafReaderScreen() {
  const nav = useNavigation<Nav>();
  const { params } = useRoute<Route>();
  const { scheme, solar } = useThemePalette();
  const theme = useMushafReaderStore(st => st.theme);
  const c = theme
    ? getSurahReaderColors(theme)
    : solar?.reader ?? getSurahReaderColors(scheme);
  const scale = useMushafReaderStore(st => st.fontScale);
  const show = useMushafReaderStore(st => st.showTranslation);
  const {
    setShowTranslation,
    setLastReadPage,
    setFontScale,
    addBookmark,
    removeBookmark,
  } = useMushafReaderStore.getState();
  const [page, setPage] = useState(() => openingPage(params));
  const [jumpId, setJumpId] = useState(0);
  const saved = useMushafReaderStore(st =>
    st.bookmarks.find(b => b.page === page),
  );
  const list = useRef<FlatList<number>>(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const reduced = useReducedMotion();
  useEffect(() => {
    setLastReadPage(page);
  }, [page, setLastReadPage]);

  const jump = (n: number) => {
    if (n === page || n < 1 || n > pages.length) return;
    // Recreate the small render window for distant jumps. A pending native
    // scroll can otherwise restore the old offset when the keyboard closes.
    if (Math.abs(n - page) > 1) setJumpId(id => id + 1);
    else
      list.current?.scrollToOffset({
        offset: width * (n - 1),
        animated: !reduced,
      });
    setPage(n);
  };

  // Zoom the clipped viewport on the UI thread. Shaping all Arabic text on
  // every gesture event was expensive, so commit just once on release.
  const zoom = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const pinch = useMemo(
    () =>
      Gesture.Pinch()
        .onStart(e => {
          x.value = e.focalX - width / 2;
          y.value = e.focalY - height / 2;
        })
        .onUpdate(e => {
          zoom.value = Math.min(1.6, Math.max(0.85, scale * e.scale)) / scale;
        })
        .onFinalize((_, ok) => {
          if (ok)
            scheduleOnRN(
              setFontScale,
              Math.round(100 * scale * zoom.value) / 100,
            );
          zoom.value = 1;
        }),
    [width, height, scale, x, y, zoom, setFontScale],
  );
  const preview = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value * (1 - zoom.value) },
      { translateY: y.value * (1 - zoom.value) },
      { scale: zoom.value },
    ],
  }));
  const layout = useCallback(
    (_: unknown, index: number) => ({
      length: width,
      offset: index * width,
      index,
    }),
    [width],
  );
  const renderPage = useCallback(
    ({ item }: { item: number }) => (
      <MushafPageSlide
        page={item}
        width={width}
        height={height}
        colors={c}
        scale={scale}
        showTranslation={show}
      />
    ),
    [width, height, c, scale, show],
  );
  return (
    <ReadingFrame
      mode="mushaf"
      colors={c}
      current={page}
      count={pages.length}
      subtitle={`Page ${page} of ${pages.length}  ·  Para ${juzForMushafPage(
        page,
      )}`}
      jump={jump}
      back={() => nav.goBack()}
      saved={!!saved}
      toggleSave={() =>
        saved
          ? removeBookmark(saved.page, saved.surah, saved.ayah)
          : addBookmark({ page, ...getPageStart(page) })
      }
      footer={
        <TranslationSwitch
          colors={c}
          visible={show}
          setVisible={setShowTranslation}
        />
      }
    >
      <View
        style={s.fill}
        onLayout={({ nativeEvent: { layout: box } }) =>
          setSize({ width: box.width, height: box.height })
        }
      >
        {width > 0 && height > 0 && (
          <GestureDetector gesture={pinch}>
            <Animated.View style={[s.fill, preview]}>
              <FlatList
                key={`${width}:${jumpId}`}
                ref={list}
                data={pages}
                horizontal
                pagingEnabled
                initialScrollIndex={page - 1}
                getItemLayout={layout}
                renderItem={renderPage}
                initialNumToRender={1}
                windowSize={3}
                maxToRenderPerBatch={2}
                showsHorizontalScrollIndicator={false}
                directionalLockEnabled
                onMomentumScrollEnd={e => {
                  const n =
                    Math.round(e.nativeEvent.contentOffset.x / width) + 1;
                  if (n >= 1 && n <= pages.length) setPage(n);
                }}
              />
            </Animated.View>
          </GestureDetector>
        )}
      </View>
    </ReadingFrame>
  );
}
const s = StyleSheet.create({ fill: { flex: 1 } });

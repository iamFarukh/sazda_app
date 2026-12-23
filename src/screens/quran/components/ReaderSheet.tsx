import { useMemo, useRef } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { pickerStart } from '../readerLayout';
import { TrueSheet } from '@lodev09/react-native-true-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Minus, Plus, X } from 'lucide-react-native';
import { MotionPressable } from '../../../components/atoms/MotionPressable';
import { useTrueSheetOpenSync } from '../../../hooks/useTrueSheetOpenSync';
import {
  getSurahReaderColors,
  type SurahReaderColors,
} from '../../../services/quran/surahReaderAppearance';
import { useQuranProgressStore } from '../../../store/quranProgressStore';
import { fontFamilies, getFontConfig } from '../../../theme/typography';
import { hapticLight } from '../../../utils/appHaptics';

const themes = [null, 'light', 'sepia', 'dark'] as const;
type SheetProps = {
  page: 'appearance' | 'jump';
  colors: SurahReaderColors;
  current: number;
  count: number;
  jump: (ayah: number) => void;
  close: () => void;
};

function Appearance({ colors: c }: { colors: SurahReaderColors }) {
  const theme = useQuranProgressStore(state => state.surahReaderTheme);
  const scale = useQuranProgressStore(state => state.surahReaderFontScale);
  const translation = useQuranProgressStore(state => state.showTranslation);
  const { setSurahReaderTheme, setSurahReaderFontScale, setShowTranslation } =
    useQuranProgressStore.getState();
  const label = [s.label, { color: c.ink }];
  const rule = [s.option, { borderColor: c.line }];
  return (
    <>
      <Text style={label}>Page color</Text>
      <View style={s.swatches}>
        {themes.map((t, i) => {
          const sample = t ? getSurahReaderColors(t) : c;
          const name = ['App', 'Light', 'Sepia', 'Dark'][i];
          return (
            <MotionPressable
              accessibilityLabel={t ? name : 'Follow app appearance'}
              accessibilityRole="radio"
              accessibilityState={{ checked: t === theme }}
              key={name}
              style={s.choice}
              onPress={() => {
                setSurahReaderTheme(t);
                hapticLight();
              }}
            >
              <View
                style={[
                  s.frame,
                  { borderColor: t === theme ? c.accent : c.line },
                ]}
              >
                <View style={[s.sample, { backgroundColor: sample.paper }]}>
                  <Text
                    style={[s.aa, { color: sample.ink }]}
                    maxFontSizeMultiplier={1.2}
                  >
                    Aa
                  </Text>
                </View>
              </View>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[s.caption, { color: t === theme ? c.accent : c.muted }]}
              >
                {name}
              </Text>
            </MotionPressable>
          );
        })}
      </View>
      <View style={rule}>
        <Text style={label}>Text size</Text>
        <View style={[s.stepper, { backgroundColor: c.soft }]}>
          <MotionPressable
            accessibilityLabel="Smaller text"
            disabled={scale <= 0.85}
            style={s.hit}
            onPress={() => setSurahReaderFontScale(scale - 0.05)}
          >
            <Minus size={20} color={scale <= 0.85 ? c.muted : c.accent} />
          </MotionPressable>
          <Text
            accessibilityLiveRegion="polite"
            style={[s.percent, { color: c.ink }]}
            maxFontSizeMultiplier={1.35}
          >
            {Math.round(scale * 100)}%
          </Text>
          <MotionPressable
            accessibilityLabel="Larger text"
            disabled={scale >= 1.6}
            style={s.hit}
            onPress={() => setSurahReaderFontScale(scale + 0.05)}
          >
            <Plus size={20} color={scale >= 1.6 ? c.muted : c.accent} />
          </MotionPressable>
        </View>
      </View>
      <View style={rule}>
        <Text style={label}>English translation</Text>
        <Switch
          accessibilityLabel="English translation"
          trackColor={{ true: c.accent, false: c.line }}
          thumbColor={c.paper}
          value={translation}
          onValueChange={setShowTranslation}
        />
      </View>
    </>
  );
}

const rowHeight = 54;
export function ReaderSheet({
  page,
  colors: c,
  current,
  count,
  jump,
  close,
}: SheetProps) {
  const { height, width, fontScale } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const sheet = useRef<TrueSheet>(null);
  const grid = useRef<FlatList<number[]>>(null);
  const didDismiss = useTrueSheetOpenSync(sheet, true, close);
  const dismiss = () => sheet.current?.dismiss();
  const jumping = page === 'jump';
  const columns = Math.max(3, Math.min(7, Math.floor((width - 36) / 51)));
  const rows = useMemo(
    () =>
      Array.from({ length: Math.ceil(count / columns) }, (_, row) =>
        Array.from(
          { length: columns },
          (_cell, col) => row * columns + col + 1,
        ),
      ),
    [count, columns],
  );
  // TrueSheet first measures its content at full screen height. Re-anchor
  // to the visible detent after that pass, especially for the final rows.
  const paddingBottom = Math.max(22, bottom + 12);
  const pageRows = Math.max(
    1,
    Math.min(8, Math.floor((height * 0.9 - 88 - paddingBottom) / rowHeight)),
  );
  const startRow = pickerStart(current, columns, rows.length, pageRows);
  const alignSelection = () =>
    grid.current?.scrollToOffset({
      offset: startRow * rowHeight,
      animated: false,
    });
  const detent = Math.min(
    0.9,
    ((jumping
      ? Math.min(rows.length, 8) * rowHeight
      : 356 * Math.min(1.35, fontScale)) +
      88 +
      paddingBottom) /
      height,
  );
  return (
    <TrueSheet
      ref={sheet}
      cornerRadius={30}
      backgroundColor={c.paper}
      detents={[detent]}
      scrollable
      dimmed
      grabber={false}
      insetAdjustment="never"
      onDidDismiss={didDismiss}
      onDidPresent={alignSelection}
    >
      <View style={[s.handle, { backgroundColor: c.muted }]} />
      <View style={s.top}>
        <Text
          accessibilityRole="header"
          style={[s.title, { color: c.ink }]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {jumping ? 'Go to ayah' : 'Reading preferences'}
        </Text>
        <MotionPressable
          style={[s.hit, { backgroundColor: c.soft }]}
          onPress={dismiss}
          accessibilityLabel="Close"
        >
          <X color={c.ink} size={20} />
        </MotionPressable>
      </View>
      {jumping ? (
        <FlatList
          nestedScrollEnabled
          data={rows}
          ref={grid}
          initialScrollIndex={startRow}
          onLayout={alignSelection}
          key={columns}
          getItemLayout={(_, index) => ({
            length: rowHeight,
            offset: index * rowHeight,
            index,
          })}
          keyExtractor={row => String(row[0])}
          contentContainerStyle={[s.grid, { paddingBottom }]}
          renderItem={({ item }) => (
            <View style={s.numbers}>
              {item.map(n =>
                n > count ? (
                  <View key={n} style={s.cell} />
                ) : (
                  <Pressable
                    key={n}
                    style={s.cell}
                    accessibilityLabel={`Go to ayah ${n}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: n === current }}
                    onPress={() => {
                      dismiss();
                      jump(n);
                    }}
                  >
                    {({ pressed }) => (
                      <View
                        style={[
                          s.hit,
                          {
                            backgroundColor:
                              n === current
                                ? c.accent
                                : pressed
                                ? c.soft
                                : c.paper,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            s.digit,
                            { color: n === current ? c.paper : c.ink },
                          ]}
                          maxFontSizeMultiplier={1.35}
                          adjustsFontSizeToFit
                          numberOfLines={1}
                        >
                          {n}
                        </Text>
                      </View>
                    )}
                  </Pressable>
                ),
              )}
            </View>
          )}
        />
      ) : (
        <ScrollView
          nestedScrollEnabled
          contentContainerStyle={[s.content, { paddingBottom }]}
        >
          <Appearance colors={c} />
          <MotionPressable
            onPress={dismiss}
            style={[s.done, { backgroundColor: c.accent }]}
          >
            <Text style={[s.label, { color: c.paper }]}>Done</Text>
          </MotionPressable>
        </ScrollView>
      )}
    </TrueSheet>
  );
}
const s = StyleSheet.create({
  handle: {
    alignSelf: 'center',
    height: 4,
    width: 38,
    borderRadius: 3,
    opacity: 0.36,
    marginTop: 10,
  },
  top: {
    paddingHorizontal: 22,
    height: 74,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  title: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    fontSize: 27,
    flex: 1,
    includeFontPadding: false,
  },
  hit: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  content: { paddingHorizontal: 22 },
  grid: { paddingHorizontal: 16 },
  numbers: { height: rowHeight, flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  digit: {
    ...getFontConfig(fontFamilies.headline, '700'),
    fontSize: 16,
    fontVariant: ['tabular-nums'],
  },
  label: {
    ...getFontConfig(fontFamilies.body, '700'),
    fontSize: 16,
    flexShrink: 1,
  },
  swatches: { flexDirection: 'row', gap: 10, marginTop: 14, marginBottom: 20 },
  choice: { flex: 1, gap: 6, alignItems: 'center' },
  frame: { padding: 3, borderRadius: 18, width: '100%', borderWidth: 2 },
  sample: {
    borderRadius: 13,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aa: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    fontSize: 27,
    includeFontPadding: false,
  },
  caption: { ...getFontConfig(fontFamilies.body, '600'), fontSize: 13 },
  option: {
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 8,
    minHeight: 74,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stepper: { flexDirection: 'row', alignItems: 'center', borderRadius: 24 },
  percent: {
    ...getFontConfig(fontFamilies.headline, '800'),
    fontSize: 15,
    minWidth: 54,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  done: {
    minHeight: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
});

import { useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { TranslationSwitch } from './TranslationControl';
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
import { useMushafReaderStore } from '../../../store/mushafReaderStore';
import { useQuranProgressStore } from '../../../store/quranProgressStore';
import { fontFamilies, getFontConfig } from '../../../theme/typography';
import { hapticLight } from '../../../utils/appHaptics';

const themes = [null, 'light', 'sepia', 'dark'] as const;
type SheetProps = {
  mode?: 'mushaf' | 'tafsir' | 'surah';
  page: 'appearance' | 'jump';
  colors: SurahReaderColors;
  current: number;
  count: number;
  jump: (ayah: number) => void;
  close: () => void;
};

function Appearance({ colors: c, mode }: Pick<SheetProps, 'colors' | 'mode'>) {
  const book = mode === 'mushaf';
  const pageTheme = useMushafReaderStore(st => (book ? st.theme : null));
  const pageSize = useMushafReaderStore(st => (book ? st.fontScale : null));
  const surahTheme = useQuranProgressStore(st =>
    book ? null : st.surahReaderTheme,
  );
  const surahSize = useQuranProgressStore(st => st.surahReaderFontScale);
  const theme = book ? pageTheme : surahTheme;
  const scale = pageSize ?? surahSize;
  const { setTheme, setFontScale } = useMushafReaderStore.getState();
  const surah = useQuranProgressStore.getState();
  const changeTheme = book ? setTheme : surah.setSurahReaderTheme;
  const changeSize = book ? setFontScale : surah.setSurahReaderFontScale;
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
                changeTheme(t);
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
            onPress={() => changeSize(scale - 0.05)}
          >
            <Minus size={20} color={scale <= 0.85 ? c.muted : c.accent} />
          </MotionPressable>
          <MotionPressable
            accessibilityLabel={`Text size ${Math.round(
              scale * 100,
            )} percent. Reset to 100 percent`}
            style={s.reset}
            onPress={() => changeSize(1)}
          >
            <Text
              accessibilityLiveRegion="polite"
              style={[s.percent, { color: c.ink }]}
              maxFontSizeMultiplier={1.35}
            >
              {Math.round(scale * 100)}%
            </Text>
          </MotionPressable>
          <MotionPressable
            accessibilityLabel="Larger text"
            disabled={scale >= 1.6}
            style={s.hit}
            onPress={() => changeSize(scale + 0.05)}
          >
            <Plus size={20} color={scale >= 1.6 ? c.muted : c.accent} />
          </MotionPressable>
        </View>
      </View>
      {mode === 'surah' && <TranslationOptions colors={c} />}
    </>
  );
}
function TranslationOptions({ colors: c }: Pick<SheetProps, 'colors'>) {
  const show = useQuranProgressStore(st => st.showTranslation);
  return (
    <View style={[s.option, { borderColor: c.line }]}>
      <TranslationSwitch
        colors={c}
        visible={show}
        setVisible={useQuranProgressStore.getState().setShowTranslation}
      />
    </View>
  );
}

// Keep typing local to the input. Re-rendering the native sheet while its
// keyboard is moving can reset the sheet position mid-tap on Android.
function PageEntry({
  count,
  colors: c,
  jump,
  dismiss,
}: Pick<SheetProps, 'count' | 'colors' | 'jump'> & { dismiss: () => void }) {
  const [entry, setEntry] = useState('');
  const valid =
    Number.isInteger(Number(entry)) &&
    Number(entry) >= 1 &&
    Number(entry) <= count;
  const submit = () => {
    if (!valid) return;
    dismiss();
    jump(Number(entry));
  };

  return (
    <View style={s.direct}>
      <TextInput
        value={entry}
        onChangeText={input => setEntry(input.replace(/[^0-9]/g, ''))}
        onSubmitEditing={submit}
        keyboardType="number-pad"
        returnKeyType="go"
        submitBehavior={valid ? 'blurAndSubmit' : 'submit'}
        accessibilityHint="Enter a page number and press Go"
        maxLength={3}
        placeholder={`Page 1–${count}`}
        placeholderTextColor={c.muted}
        accessibilityLabel={`Page number, 1 to ${count}`}
        style={[s.input, { backgroundColor: c.soft, color: c.ink }]}
      />
      {Platform.OS !== 'android' && (
        <MotionPressable
          style={[s.submit, { backgroundColor: valid ? c.accent : c.soft }]}
          disabled={!valid}
          accessibilityState={{ disabled: !valid }}
          accessibilityLabel="Go to entered page"
          onPress={submit}
        >
          <Text style={[s.label, { color: valid ? c.paper : c.muted }]}>
            Go
          </Text>
        </MotionPressable>
      )}
    </View>
  );
}

const rowHeight = 54;
export function ReaderSheet({
  mode = 'surah',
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
  const dismiss = () => {
    Keyboard.dismiss();
    sheet.current?.dismiss();
  };
  const unit = mode === 'mushaf' ? 'page' : 'ayah';
  const jumping = page === 'jump';
  const direct = jumping && mode === 'mushaf';
  const topHeight = direct ? 152 : 88;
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
    Math.min(
      8,
      Math.floor((height * 0.9 - topHeight - paddingBottom) / rowHeight),
    ),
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
      : (mode === 'surah' ? 368 : 294) * Math.min(1.35, fontScale)) +
      topHeight +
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
          {jumping ? `Go to ${unit}` : 'Reading preferences'}
        </Text>
        <MotionPressable
          style={[s.hit, { backgroundColor: c.soft }]}
          onPress={dismiss}
          accessibilityLabel="Close"
        >
          <X color={c.ink} size={20} />
        </MotionPressable>
      </View>
      {direct && (
        <PageEntry count={count} colors={c} jump={jump} dismiss={dismiss} />
      )}
      {jumping ? (
        <FlatList
          keyboardShouldPersistTaps="handled"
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
                    accessibilityLabel={`Go to ${unit} ${n}`}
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
          <Appearance mode={mode} colors={c} />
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
  direct: {
    height: 64,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 22,
    paddingBottom: 14,
  },
  input: {
    flex: 1,
    paddingHorizontal: 18,
    borderRadius: 22,
    fontSize: 16,
    ...getFontConfig(fontFamilies.body, '600'),
  },
  submit: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 72,
    borderRadius: 22,
  },
  reset: { minHeight: 44, justifyContent: 'center' },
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

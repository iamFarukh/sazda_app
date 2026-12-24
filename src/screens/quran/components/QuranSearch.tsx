import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { ChevronRight, Search, X, CircleX } from 'lucide-react-native';
import Animated, {
  Easing,
  useAnimatedReaction,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { MotionPressable } from '../../../components/atoms/MotionPressable';
import { fontFamilies, getFontConfig } from '../../../theme/typography';
import { sanctuary as ink, useHomeTheme } from '../../home/homeTheme';
import { phase } from '../../onboarding/journeyMotion';
import type { ReadingRow } from '../quranLibrary';
import { LibraryRow } from './QuranLibraryRows';

type Props = {
  search: (input: string) => ReadingRow[];
  open: (surah: number, ayah: number) => void;
  openIndex: () => void;
  active: boolean;
  setActive: (active: boolean) => void;
  progress: SharedValue<number>;
  headerHeight: number;
  inset: number;
};

export const QuranSearch = memo(function QuranSearchView({
  search,
  open,
  openIndex,
  active,
  setActive,
  progress,
  headerHeight,
  inset,
}: Props) {
  const c = useHomeTheme();
  const reduced = useReducedMotion();
  const { width: windowWidth, fontScale } = useWindowDimensions();
  const pillWidth = Math.round(58 + 50 * Math.min(1.3, fontScale));
  // Before the first search only the launcher needs to exist. Keep the
  // field and results mounted through subsequent close/reopen transitions.
  const [opened, setOpened] = useState(active);
  const [query, setQuery] = useState('');

  const input = useRef<React.ComponentRef<typeof TextInput>>(null);
  const resultsRef = useRef<FlatList<ReadingRow>>(null);
  const results = useMemo(() => search(query), [query, search]);
  const typing = !!query.trim();
  const width = useSharedValue(Math.min(660, windowWidth) - 40);
  const wanted = useRef(false);

  const close = useCallback(() => {
    wanted.current = false;
    Keyboard.dismiss();
    setActive(false);
  }, [setActive]);
  const focusInput = useCallback(() => {
    if (wanted.current) input.current?.focus();
  }, []);
  const finishClose = useCallback(() => {
    if (wanted.current) return;
    resultsRef.current?.scrollToOffset({ offset: 0, animated: false });
    setQuery('');
  }, []);
  // One uninterrupted track owns both directions. Keep the query visible
  // until the sheet is gone, even when the keyboard dismisses immediately.
  useEffect(() => {
    wanted.current = active;

    if (reduced) {
      progress.value = active ? 1 : 0;
      if (!active) finishClose();
      return;
    }
    progress.value = withTiming(
      active ? 1 : 0,
      {
        duration: active ? 460 : 350,
        easing: Easing.bezier(0.32, 0.06, 0.17, 1),
      },
      done => {
        if (done && !active) scheduleOnRN(finishClose);
      },
    );
  }, [active, reduced, progress, finishClose]);
  useAnimatedReaction(
    () => active && progress.value >= 0.9,
    (ready, previous) => {
      if (ready && !previous) scheduleOnRN(focusInput);
    },
  );
  useFocusEffect(
    useCallback(() => {
      if (!active) return;
      wanted.current = true;
      const field = input.current;
      const back = BackHandler.addEventListener('hardwareBackPress', () => {
        close();
        return true;
      });
      return () => {
        back.remove();
        wanted.current = false;
        field?.blur();
      };
    }, [active, close]),
  );

  // The pill, glass and magnifier are the same elements in both states.
  // Only the empty outline changes size. The input always has its final width.
  const outline = useAnimatedStyle(() => ({
    left: Math.max(0, width.value - pillWidth) * (1 - progress.value),
    right: 44 * progress.value,
  }));
  const glyph = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: Math.max(0, width.value - pillWidth) * (1 - progress.value),
      },
    ],
  }));
  const label = useAnimatedStyle(() => ({
    opacity: 1 - phase(progress.value, 0, 0.23),
  }));
  const editor = useAnimatedStyle(() => ({
    opacity: phase(progress.value, 0.8, 1),
    transform: [
      {
        translateX: reduced
          ? 0
          : Math.max(0, width.value - pillWidth) * (1 - progress.value),
      },
    ],
  }));
  const cancel = useAnimatedStyle(() => ({
    opacity: phase(progress.value, 0.42, 0.91),
    transform: [{ scale: reduced ? 1 : 0.8 + 0.2 * progress.value }],
  }));
  const panel = useAnimatedStyle(() => ({
    opacity: phase(progress.value, 0.06, 0.75),
  }));
  const resultStyle = useAnimatedStyle(() => ({
    opacity: phase(progress.value, 0.49, 1),
    transform: [{ translateY: reduced ? 0 : 24 * (1 - progress.value) }],
  }));
  const renderResult = useCallback(
    ({ item }: { item: ReadingRow }) => <LibraryRow item={item} open={open} />,
    [open],
  );
  const update = (next: string) => {
    if (resultsRef.current && results.length > 4)
      resultsRef.current.scrollToOffset({ offset: 0, animated: false });
    setQuery(next);
  };
  const submit = () => {
    if (typing && results.length === 1) open(results[0].surah, results[0].ayah);
    else Keyboard.dismiss();
  };
  return (
    <View
      pointerEvents="box-none"
      style={StyleSheet.absoluteFill}
      accessibilityViewIsModal={active}
    >
      <View
        pointerEvents="box-none"
        style={[s.header, { height: headerHeight, paddingTop: inset + 4 }]}
      >
        <View
          pointerEvents="box-none"
          style={s.control}
          onLayout={e => {
            width.value = e.nativeEvent.layout.width;
          }}
        >
          <Animated.View pointerEvents="none" style={[s.outline, outline]} />
          <Animated.View pointerEvents="none" style={[s.glyph, glyph]}>
            <Search color={ink.accent} size={18} strokeWidth={1.9} />
          </Animated.View>
          <Animated.View
            style={[s.launch, { width: pillWidth }, label]}
            pointerEvents={active ? 'none' : 'auto'}
            importantForAccessibility={active ? 'no-hide-descendants' : 'auto'}
            accessibilityElementsHidden={active}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Search the Quran"
              onPress={() => {
                wanted.current = true;
                setOpened(true);
                setActive(true);
              }}
              style={s.trigger}
            >
              <Text style={s.searchText} maxFontSizeMultiplier={1.3}>
                Search
              </Text>
            </Pressable>
          </Animated.View>
          {(opened || active) && (
            <View
              style={s.inline}
              pointerEvents={active ? 'auto' : 'none'}
              accessibilityElementsHidden={!active}
              importantForAccessibility={
                active ? 'auto' : 'no-hide-descendants'
              }
            >
              <Animated.View style={[s.field, editor]}>
                <TextInput
                  ref={input}
                  value={query}
                  onChangeText={update}
                  onSubmitEditing={submit}
                  editable={active}
                  style={s.input}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardAppearance="dark"
                  placeholderTextColor={ink.muted}
                  selectionColor={ink.accent}
                  accessibilityLabel="Search by surah, para (juz) or ayah"
                  placeholder="Surah, Para or 2:255"
                  returnKeyType="search"
                />
                {!!query && (
                  <MotionPressable
                    accessibilityLabel="Clear search"
                    style={s.hit}
                    onPress={() => {
                      update('');
                      focusInput();
                    }}
                  >
                    <CircleX color={ink.muted} size={18} />
                  </MotionPressable>
                )}
              </Animated.View>
              <Animated.View style={cancel}>
                <MotionPressable
                  accessibilityLabel="Close search"
                  style={s.hit}
                  onPress={close}
                >
                  <X color={ink.ink} size={22} />
                </MotionPressable>
              </Animated.View>
            </View>
          )}
        </View>
      </View>
      {(opened || active) && (
        <Animated.View
          accessibilityElementsHidden={!active}
          importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
          pointerEvents={active ? 'auto' : 'none'}
          style={[
            s.panel,
            { top: headerHeight, backgroundColor: c.paper },
            panel,
          ]}
        >
          <Animated.View style={[s.flex, resultStyle]}>
            <KeyboardAvoidingView
              style={s.flex}
              behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
              <FlatList
                ref={resultsRef}
                data={results}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                automaticallyAdjustKeyboardInsets={false}
                contentContainerStyle={s.results}
                ListHeaderComponent={
                  <View style={s.row}>
                    <Text
                      accessibilityRole="header"
                      accessibilityLiveRegion="polite"
                      style={[s.title, { color: c.ink }]}
                    >
                      {typing
                        ? `${results.length} ${
                            results.length === 1 ? 'result' : 'results'
                          }`
                        : 'Popular surahs'}
                    </Text>
                    {!typing && (
                      <MotionPressable onPress={openIndex} style={s.link}>
                        <Text style={[s.label, { color: c.accent }]}>
                          Full index
                        </Text>
                        <ChevronRight color={c.accent} size={16} />
                      </MotionPressable>
                    )}
                  </View>
                }
                ListEmptyComponent={
                  <View style={s.empty}>
                    <Text style={[s.hint, { color: c.muted }]}>
                      Try a surah name or number, Para 1 to 30, or an ayah like
                      2:255.
                    </Text>
                    <MotionPressable
                      onPress={() => {
                        update('');
                        input.current?.focus();
                      }}
                      style={s.link}
                    >
                      <Text style={[s.label, { color: c.accent }]}>
                        Clear search
                      </Text>
                    </MotionPressable>
                  </View>
                }
                renderItem={renderResult}
              />
            </KeyboardAvoidingView>
          </Animated.View>
        </Animated.View>
      )}
    </View>
  );
});

const s = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    justifyContent: 'center',
    maxWidth: 660,
    width: '100%',
    alignSelf: 'center',
  },
  control: { height: 46, justifyContent: 'center' },
  outline: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: 24,
    backgroundColor: ink.surface,
    borderWidth: 1,
    borderColor: '#ADD7CA44',
  },
  glyph: { position: 'absolute', left: 15, top: 14 },
  launch: { position: 'absolute', right: 0, height: 46 },
  trigger: { flex: 1, justifyContent: 'center', paddingLeft: 42 },
  searchText: {
    ...getFontConfig(fontFamilies.body, '600'),
    fontSize: 14,
    includeFontPadding: false,
    color: ink.ink,
  },
  inline: { flexDirection: 'row', alignItems: 'center', height: 46 },
  field: {
    flex: 1,
    flexDirection: 'row',
    paddingLeft: 43,
    alignItems: 'center',
  },
  input: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 16,
    color: ink.ink,
    flex: 1,
    paddingVertical: 0,
    height: 46,
  },
  hit: {
    width: 44,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  results: { paddingBottom: 90 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    alignItems: 'center',
    maxWidth: 660,
    alignSelf: 'center',
    width: '100%',
    minHeight: 60,
    gap: 10,
    marginTop: 8,
  },
  title: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    fontSize: 25,
    includeFontPadding: false,
    flexShrink: 1,
  },
  link: { flexDirection: 'row', alignItems: 'center', minHeight: 46, gap: 3 },
  label: { ...getFontConfig(fontFamilies.body, '700'), fontSize: 14 },
  empty: {
    alignItems: 'flex-start',
    width: '100%',
    alignSelf: 'center',
    maxWidth: 660,
    paddingHorizontal: 20,
  },
  hint: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 15,
    lineHeight: 23,
  },
});

import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Bookmark,
  BookOpen,
  Pause,
  Play,
  RefreshCw,
} from 'lucide-react-native';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { getFontConfig, fontFamilies } from '../../../theme/typography';
import type { SurahReaderColors } from '../../../services/quran/surahReaderAppearance';
import type { AyahReaderRow } from '../../../services/quranApi';
import { useQuranProgressStore } from '../../../store/quranProgressStore';
import { openingText } from '../readerLayout';
import { hapticLight } from '../../../utils/appHaptics';

type Props = {
  item: AyahReaderRow;
  surah: number;
  colors: SurahReaderColors;
  scale: number;
  translation: boolean;
  playback: 'playing' | 'loading' | 'paused' | null;
  fetching: boolean;
  play: (item: AyahReaderRow) => void;
  tafsir: (n: number) => void;
};

const feedback = ({ pressed }: { pressed: boolean }) => [
  s.hit,
  pressed && s.press,
];

export const ReaderVerse = memo(function ReaderVerseView({
  item,
  surah,
  colors: c,
  scale,
  translation,
  playback,
  fetching,
  play,
  tafsir,
}: Props) {
  const n = item.numberInSurah;
  const opening = openingText(surah, n, item.arabic);
  const saved = useQuranProgressStore(state =>
    state.bookmarks.some(b => b.surahNumber === surah && b.ayahNumber === n),
  );
  const reduced = useReducedMotion();
  const waiting = playback === 'loading' || (!item.audioUrl && fetching);
  const playingNow = playback === 'playing';
  const unavailable = !item.audioUrl && !fetching;
  const audioInk = playback ? c.paper : waiting ? c.muted : c.accent;
  const AudioIcon = unavailable ? RefreshCw : playingNow ? Pause : Play;
  const audioLabel = unavailable
    ? 'Retry recitation'
    : waiting
    ? 'Loading recitation'
    : playingNow
    ? 'Pause recitation'
    : 'Play recitation';
  const mark = () => {
    const state = useQuranProgressStore.getState();
    if (state.isBookmarked(surah, n)) state.removeBookmark(surah, n);
    else state.addBookmark(surah, n);
    hapticLight();
  };
  const medallion = { borderColor: c.trim, backgroundColor: c.ivory };
  return (
    <View style={[s.row, playback && { backgroundColor: c.soft }]}>
      {opening && (
        <Text
          accessibilityLanguage="ar"
          style={[
            s.arabic,
            s.opening,
            {
              color: c.gold,
              fontSize: 26 * scale,
              lineHeight: Math.round(51 * scale),
            },
          ]}
        >
          {opening.opening}
        </Text>
      )}
      <View style={s.tools}>
        <View
          style={s.medallion}
          accessible
          accessibilityLabel={`Ayah ${n}`}
          accessibilityRole="header"
        >
          <View style={[s.square, medallion]} />
          <View style={[s.square, s.diamond, medallion]} />
          <Text
            style={[s.number, { color: c.gold }]}
            maxFontSizeMultiplier={1.2}
          >
            {n}
          </Text>
        </View>
        <View
          style={[s.rule, { backgroundColor: playback ? c.trim : c.line }]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${audioLabel}, ayah ${n}`}
          accessibilityState={{ busy: waiting, disabled: waiting }}
          style={feedback}
          disabled={waiting}
          onPress={() => play(item)}
        >
          <View
            style={[
              s.listen,
              { backgroundColor: playback ? c.accent : c.soft },
            ]}
          >
            <AudioIcon
              size={16}
              strokeWidth={1.7}
              color={audioInk}
              fill={unavailable ? 'none' : audioInk}
            />
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Tafseer for ayah ${n}`}
          style={feedback}
          onPress={() => tafsir(n)}
        >
          <BookOpen size={20} strokeWidth={1.7} color={c.muted} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${
            saved ? 'Remove bookmark from' : 'Bookmark'
          } ayah ${n}`}
          accessibilityState={{ selected: saved }}
          style={feedback}
          onPress={mark}
        >
          {saved ? (
            <Animated.View
              entering={reduced ? undefined : FadeIn.duration(170)}
            >
              <Bookmark
                size={20}
                color={c.gold}
                fill={c.gold}
                strokeWidth={1.7}
              />
            </Animated.View>
          ) : (
            <Bookmark size={20} color={c.muted} fill="none" strokeWidth={1.7} />
          )}
        </Pressable>
      </View>
      <Text
        style={[
          s.arabic,
          {
            fontSize: 29 * scale,
            lineHeight: Math.round(56 * scale),
            color: c.ink,
          },
        ]}
        accessibilityLanguage="ar"
        textBreakStrategy="simple"
      >
        {opening?.verse ?? item.arabic}
      </Text>
      {translation && !!item.translation && (
        <Text
          style={[
            s.translation,
            {
              fontSize: 16 * scale,
              lineHeight: Math.round(27 * scale),
              color: c.body,
            },
          ]}
        >
          {item.translation}
        </Text>
      )}
    </View>
  );
});

const s = StyleSheet.create({
  opening: { textAlign: 'center', marginBottom: 14 },
  row: {
    alignSelf: 'center',
    width: '100%',
    maxWidth: 684,
    paddingHorizontal: 22,
    paddingTop: 9,
    paddingBottom: 18,
  },
  tools: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: -12,
    marginLeft: -2,
    marginBottom: 5,
  },
  medallion: {
    width: 40,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  number: {
    ...getFontConfig(fontFamilies.headline, '800'),
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  square: {
    position: 'absolute',
    width: 29,
    height: 29,
    borderRadius: 5,
    borderWidth: StyleSheet.hairlineWidth,
  },
  diamond: { transform: [{ rotate: '45deg' }] },
  rule: { height: 1, flex: 1, marginLeft: 14, marginRight: 10 },
  listen: {
    height: 32,
    width: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  hit: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  press: { opacity: 0.5 },
  arabic: {
    ...getFontConfig(fontFamilies.arabic, '400'),
    textAlign: 'right',
    writingDirection: 'rtl',
    includeFontPadding: false,
  },
  translation: {
    marginTop: 8,
    ...getFontConfig(fontFamilies.body, '500'),
    textAlign: 'left',
    writingDirection: 'ltr',
  },
});

import { memo, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { iterateAyahsOnPage } from '../../../services/mushaf/mushafPageMap';
import { toArabicIndicDigits } from '../../../services/mushaf/arabicNumerals';
import { QURAN_TRANSLATION_CREDITS } from '../../../services/quranApi';
import type { SurahReaderColors } from '../../../services/quran/surahReaderAppearance';
import { useQuranProgressStore } from '../../../store/quranProgressStore';
import { fontFamilies, getFontConfig } from '../../../theme/typography';
import {
  ReadingHeading,
  ReadingState,
  TranslationText,
} from '../components/ReadingFrame';
import { useReadingText } from '../useReadingText';
import { openingText } from '../readerLayout';
import { arabicTitle } from '../quranLibrary';

type Section = { surah: number; first: number; last: number };
type Appearance = {
  colors: SurahReaderColors;
  scale: number;
  showTranslation: boolean;
};

function sectionsOnPage(page: number) {
  const result: Section[] = [];
  for (const { surah, ayah } of iterateAyahsOnPage(page)) {
    const section = result[result.length - 1];
    if (section?.surah === surah) section.last = ayah;
    else result.push({ surah, first: ayah, last: ayah });
  }
  return result;
}

function Chapter({
  section: { surah, first, last },
  colors: c,
  scale,
  showTranslation,
}: Appearance & { section: Section }) {
  const language = useQuranProgressStore(st => st.translationLanguage);
  const { text, translations, failed, waiting, retryTranslation } =
    useReadingText(surah, showTranslation ? language : null);
  const data = text.data;
  const rows = useMemo(
    () =>
      data?.ayahs.filter(
        row => row.numberInSurah >= first && row.numberInSurah <= last,
      ),
    [data, first, last],
  );
  if (!data || !rows || rows.length !== last - first + 1)
    return (
      <ReadingState
        colors={c}
        label={`Surah ${surah}`}
        retry={text.isPending ? undefined : text.refetch}
      />
    );
  const opening = openingText(surah, first, rows[0].arabic);
  const size = (showTranslation ? 28 : 29) * scale;
  const arabic = [
    s.arabic,
    { color: c.ink, fontSize: size, lineHeight: Math.ceil(size * 2.18) },
  ];
  const name = arabicTitle(data.surah.name);
  const range = first === last ? `Ayah ${first}` : `Ayahs ${first}–${last}`;
  const marker = { color: c.gold, fontSize: size * 0.78 };
  return (
    <View>
      <ReadingHeading
        colors={c}
        title={name || data.surah.englishName}
        arabic={!!name}
        detail={name ? `${data.surah.englishName}  ·  ${range}` : range}
      />
      {opening && (
        <Text
          accessibilityLanguage="ar"
          style={[arabic, s.opening, { fontSize: 26 * scale }]}
        >
          {opening.opening}
        </Text>
      )}
      {waiting || failed ? (
        <ReadingState
          colors={c}
          label={
            language === 'hi' ? 'Hindi translation' : 'English translation'
          }
          retry={failed ? retryTranslation : undefined}
        />
      ) : null}
      {showTranslation ? (
        rows.map(({ arabic: value, numberInSurah: n }) => (
          <View key={n} style={[s.pair, { borderColor: c.line }]}>
            <Text
              selectable
              accessibilityLanguage="ar"
              textBreakStrategy="simple"
              style={arabic}
            >
              {n === 1 && opening ? opening.verse : value}
              <Text style={marker}>{` ﴿${toArabicIndicDigits(n)}﴾`}</Text>
            </Text>
            {translations?.[n] ? (
              <TranslationText
                colors={c}
                value={translations[n]}
                language={language}
                scale={scale}
              />
            ) : null}
          </View>
        ))
      ) : (
        <Text
          selectable
          textBreakStrategy="simple"
          accessibilityLanguage="ar"
          style={[arabic, s.flow]}
        >
          {rows.map(({ arabic: value, numberInSurah: n }) => (
            <Text key={n}>
              {n === 1 && opening ? opening.verse : value}
              <Text style={marker}>{` ﴿${toArabicIndicDigits(n)}﴾ `}</Text>
            </Text>
          ))}
        </Text>
      )}
      {showTranslation && translations && (
        <Text style={[s.credit, { color: c.muted }]}>
          {QURAN_TRANSLATION_CREDITS[language]}
        </Text>
      )}
    </View>
  );
}

export const MushafPageSlide = memo(function PageSlide({
  page,
  width,
  height,
  ...appearance
}: Appearance & { page: number; width: number; height: number }) {
  const sections = useMemo(() => sectionsOnPage(page), [page]);
  return (
    <ScrollView
      style={{ width, height }}
      contentContainerStyle={s.page}
      nestedScrollEnabled
      directionalLockEnabled
    >
      {sections.map(section => (
        <Chapter key={section.surah} section={section} {...appearance} />
      ))}
      <View style={s.end}>
        <View style={[s.rule, { backgroundColor: appearance.colors.trim }]} />
        <Text style={[s.pageNumber, { color: appearance.colors.gold }]}>
          {toArabicIndicDigits(page)}
        </Text>
        <View style={[s.rule, { backgroundColor: appearance.colors.trim }]} />
      </View>
    </ScrollView>
  );
});

const s = StyleSheet.create({
  page: {
    paddingHorizontal: 23,
    paddingBottom: 24,
    paddingTop: 6,
    maxWidth: 760,
    alignSelf: 'center',
    width: '100%',
  },
  arabic: {
    paddingTop: 8,
    ...getFontConfig(fontFamilies.arabic, '400'),
    writingDirection: 'rtl',
    textAlign: 'right',
  },
  opening: { textAlign: 'center', marginBottom: 8 },
  flow: { paddingBottom: 2 },
  pair: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
    paddingBottom: 22,
    gap: 10,
  },
  credit: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 12,
    lineHeight: 19,
    marginTop: 14,
  },
  end: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginTop: 4,
  },
  rule: { height: StyleSheet.hairlineWidth, width: 42 },
  pageNumber: { ...getFontConfig(fontFamilies.arabic, '700'), fontSize: 21 },
});

import { useEffect } from 'react';
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BookOpen } from 'lucide-react-native';
import { MotionPressable } from '../../components/atoms/MotionPressable';
import type { QuranStackParamList } from '../../navigation/types';
import {
  fetchAyahTafsir,
  QURAN_TRANSLATION_CREDITS,
} from '../../services/quranApi';
import { useSurahCatalog } from '../../services/quran/catalog';
import { getSurahReaderColors } from '../../services/quran/surahReaderAppearance';
import { useQuranProgressStore } from '../../store/quranProgressStore';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import { useThemePalette } from '../../theme/useThemePalette';
import {
  ReadingFrame,
  ReadingHeading,
  ReadingState,
  TranslationSwitch,
  TranslationText,
} from './components/ReadingFrame';
import { useReadingText } from './useReadingText';

type Nav = NativeStackNavigationProp<QuranStackParamList, 'Tafsir'>;
type Route = RouteProp<QuranStackParamList, 'Tafsir'>;

function commentary(surah: number, ayah: number) {
  return {
    queryKey: ['quran', 'tafsir', surah, ayah],
    queryFn: () => fetchAyahTafsir(surah, ayah),
    networkMode: 'always' as const,
    retry: false,
    staleTime: 6 * 60 * 60 * 1000,
  };
}

export function TafsirScreen() {
  const nav = useNavigation<Nav>();
  const { params } = useRoute<Route>();
  const { surahNumber: sn, ayahNumber: n } = params;
  const { scheme, solar } = useThemePalette();
  const theme = useQuranProgressStore(st => st.surahReaderTheme);
  const c = theme
    ? getSurahReaderColors(theme)
    : solar?.reader ?? getSurahReaderColors(scheme);
  const scale = useQuranProgressStore(st => st.surahReaderFontScale);
  const language = useQuranProgressStore(st => st.translationLanguage);
  const saved = useQuranProgressStore(st =>
    st.bookmarks.some(b => b.surahNumber === sn && b.ayahNumber === n),
  );
  const { data: catalog } = useSurahCatalog();
  const { text, translations, failed, retryTranslation } = useReadingText(
    sn,
    language,
  );
  const surah = text.data?.surah ?? catalog[sn - 1];
  const count = surah.numberOfAyahs;
  const verse = text.data?.ayahs.find(a => a.numberInSurah === n);
  const tafsir = useQuery(commentary(sn, n));
  const client = useQueryClient();
  useEffect(() => {
    if (!tafsir.isSuccess || n >= count) return;
    const task = setTimeout(() => {
      client.prefetchQuery(commentary(sn, n + 1));
    }, 350);
    return () => clearTimeout(task);
  }, [client, count, n, sn, tafsir.isSuccess]);
  const openReader = () => {
    const routes = nav.getState().routes;
    if (routes[routes.length - 2]?.name === 'SurahReader')
      nav.popTo('SurahReader', params);
    else nav.navigate('SurahReader', params);
  };
  const arabicSize = 30 * scale;
  const tafsirSize = 23 * scale;
  return (
    <ReadingFrame
      mode="tafsir"
      colors={c}
      current={n}
      count={count}
      subtitle={`${surah.englishName}  ·  Ayah ${n}`}
      jump={ayahNumber => nav.setParams({ ayahNumber })}
      back={() => nav.goBack()}
      saved={saved}
      toggleSave={() => {
        const { addBookmark, removeBookmark } =
          useQuranProgressStore.getState();
        if (saved) removeBookmark(sn, n);
        else addBookmark(sn, n);
      }}
      footer={
        <MotionPressable
          style={[s.read, { backgroundColor: c.soft }]}
          accessibilityLabel={`Open ayah ${n} in the surah reader`}
          onPress={openReader}
        >
          <BookOpen size={18} color={c.accent} />
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[s.readLabel, { color: c.accent }]}
          >
            Read in surah
          </Text>
        </MotionPressable>
      }
    >
      <ScrollView key={`${sn}:${n}`} contentContainerStyle={s.content}>
        {verse ? (
          <Text
            selectable
            textBreakStrategy="simple"
            accessibilityLanguage="ar"
            style={[
              s.arabic,
              s.verse,
              {
                color: c.ink,
                fontSize: arabicSize,
                lineHeight: Math.ceil(2.16 * arabicSize),
              },
            ]}
          >
            {verse.arabic}
          </Text>
        ) : (
          <ReadingState
            colors={c}
            label="ayah"
            retry={text.isPending ? undefined : text.refetch}
          />
        )}
        <View style={[s.translation, { borderColor: c.line }]}>
          <View style={s.languageRow}>
            <Text
              accessibilityRole="header"
              style={[s.label, { color: c.ink }]}
            >
              Translation
            </Text>
            <TranslationSwitch colors={c} />
          </View>
          {translations?.[n] ? (
            <>
              <TranslationText
                colors={c}
                language={language}
                value={translations[n]}
                scale={scale}
              />
              <Text style={[s.source, { color: c.muted }]}>
                {QURAN_TRANSLATION_CREDITS[language]}
              </Text>
            </>
          ) : !text.isError ? (
            <ReadingState
              colors={c}
              label={
                language === 'hi' ? 'Hindi translation' : 'English translation'
              }
              retry={failed ? retryTranslation : undefined}
            />
          ) : null}
        </View>
        <ReadingHeading
          title="Al-Muyassar"
          detail="Tafseer in Arabic"
          colors={c}
        />
        {tafsir.data ? (
          <Text
            selectable
            textBreakStrategy="simple"
            accessibilityLanguage="ar"
            style={[
              s.arabic,
              {
                color: c.body,
                fontSize: tafsirSize,
                lineHeight: Math.ceil(tafsirSize * 1.85),
              },
            ]}
          >
            {tafsir.data.text}
          </Text>
        ) : (
          <ReadingState
            colors={c}
            label="Tafseer"
            retry={
              tafsir.isError || tafsir.isPaused ? tafsir.refetch : undefined
            }
          />
        )}
      </ScrollView>
    </ReadingFrame>
  );
}
const s = StyleSheet.create({
  content: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: 24,
    paddingBottom: 34,
    paddingTop: 20,
  },
  arabic: {
    ...getFontConfig(fontFamilies.arabic, '400'),
    writingDirection: 'rtl',
    textAlign: 'right',
  },
  verse: { paddingVertical: 10, marginBottom: 14 },
  translation: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 18,
    gap: 14,
    paddingBottom: 12,
  },
  languageRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  label: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    fontSize: 24,
    includeFontPadding: false,
    flexShrink: 1,
    maxWidth: '48%',
  },
  source: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 12,
    lineHeight: 19,
  },
  read: {
    flex: 1,
    flexDirection: 'row',
    gap: 9,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 26,
    paddingHorizontal: 16,
  },
  readLabel: {
    ...getFontConfig(fontFamilies.body, '700'),
    fontSize: 15,
    flexShrink: 1,
  },
});

import { memo } from 'react';
import { MotionPressable } from '../../components/atoms/MotionPressable';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { ArrowUpRight } from 'lucide-react-native';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import type { MainTabParamList } from '../../navigation/types';
import { useHomeTheme } from './homeTheme';

const DAILY_VERSES = [
  {
    ar: 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا',
    en: '“For indeed, with hardship [will be] ease.”',
    chapter: 'Surah Ash-Sharh',
    surahNumber: 94,
    ayahNumber: 5,
  },
  {
    ar: 'لَا تَحْزَنْ إِنَّ اللَّهَ مَعَنَا',
    en: '“Do not grieve; indeed Allah is with us.”',
    chapter: 'Surah At-Tawbah',
    surahNumber: 9,
    ayahNumber: 40,
  },
  {
    ar: 'وَاسْتَعِينُوا بِالصَّبْرِ وَالصَّلَاةِ',
    en: '“And seek help through patience and prayer.”',
    chapter: 'Surah Al-Baqarah',
    surahNumber: 2,
    ayahNumber: 45,
  },
  {
    ar: 'فَاذْكُرُونِي أَذْكُرْكُمْ',
    en: '“So remember Me; I will remember you.”',
    chapter: 'Surah Al-Baqarah',
    surahNumber: 2,
    ayahNumber: 152,
  },
  {
    ar: 'إِنَّ اللَّهَ يُحِبُّ الْمُتَوَكِّلِينَ',
    en: '“Indeed, Allah loves those who rely [upon Him].”',
    chapter: "Surah Ali 'Imran",
    surahNumber: 3,
    ayahNumber: 159,
  },
  {
    ar: 'وَمَا تَشَاءُونَ إِلَّا أَن يَشَاءَ اللَّهُ',
    en: '“And you do not will except that Allah wills.”',
    chapter: 'Surah Al-Insan',
    surahNumber: 76,
    ayahNumber: 30,
  },
  {
    ar: 'وَهُوَ مَعَكُمْ أَيْنَ مَا كُنْتُمْ',
    en: '“And He is with you wherever you are.”',
    chapter: 'Surah Al-Hadid',
    surahNumber: 57,
    ayahNumber: 4,
  },
];

export const DailyAyah = memo(function DailyAyahView({
  date,
}: {
  date: string;
}) {
  const c = useHomeTheme();
  const tabs = useNavigation().getParent<NavigationProp<MainTabParamList>>();
  const verse =
    DAILY_VERSES[Number(date.replace(/-/g, '')) % DAILY_VERSES.length];
  const { surahNumber, ayahNumber } = verse;
  return (
    <MotionPressable
      style={s.verse}
      accessibilityRole="button"
      accessibilityHint="Read the full ayah in the Quran"
      onPress={() =>
        tabs?.navigate('QuranTab', {
          screen: 'SurahReader',
          params: { surahNumber, ayahNumber },
          initial: false,
        })
      }
    >
      <View style={s.verseTop}>
        <View style={[s.rule, { backgroundColor: c.line }]} />
        <Text style={[s.verseLabel, { color: c.gold }]}>Daily ayah</Text>
        <View style={[s.rule, { backgroundColor: c.line }]} />
      </View>
      <Text style={[s.arabic, { color: c.ink }]}>{verse.ar}</Text>
      <Text style={[s.translation, { color: c.ink }]}>{verse.en}</Text>
      <View style={s.source}>
        <Text style={[s.reference, { color: c.gold }]}>
          {verse.chapter} {surahNumber}:{ayahNumber}
        </Text>
        <ArrowUpRight size={15} color={c.gold} />
      </View>
    </MotionPressable>
  );
});
const s = StyleSheet.create({
  verse: { paddingTop: 21, paddingBottom: 18 },
  rule: { flex: 1, height: 1 },
  source: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 5,
    marginTop: 12,
  },
  verseTop: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  verseLabel: {
    ...getFontConfig(fontFamilies.body, '800'),
    fontSize: 11,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  arabic: {
    ...getFontConfig(fontFamilies.arabic, '400'),
    fontSize: 32,
    lineHeight: 55,
    textAlign: 'center',
    writingDirection: 'rtl',
    marginTop: 18,
  },
  translation: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
    marginTop: 12,
  },
  reference: {
    ...getFontConfig(fontFamilies.body, '700'),
    fontSize: 12,
    textAlign: 'center',
  },
});

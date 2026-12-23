import { memo, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { ChevronRight } from 'lucide-react-native';
import Svg, {
  G,
  Path,
  Rect,
  Circle,
  Defs,
  LinearGradient,
  Stop,
} from 'react-native-svg';
import type { MainTabParamList } from '../../navigation/types';
import { cachedCatalog } from '../../services/quran/catalog';
import { useQuranProgressStore } from '../../store/quranProgressStore';
import { useMushafReaderStore } from '../../store/mushafReaderStore';
import { fontFamilies, getFontConfig } from '../../theme/typography';
import { MotionPressable } from '../../components/atoms/MotionPressable';
import { useHomeTheme } from './homeTheme';

const QuranCover = memo(function Cover() {
  return (
    <Svg width={52} height={62} viewBox="0 0 52 62" accessible={false}>
      <Defs>
        <LinearGradient id="binding" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#228A75" />
          <Stop offset="1" stopColor="#003C35" />
        </LinearGradient>
      </Defs>
      <G transform="rotate(-8 26 31)">
        <Rect x={6} y={5} width={40} height={53} rx={4} fill="#093C35" />
        <Rect x={8} y={7} width={37} height={49} rx={3} fill="#FFEFCC" />
        <Rect x={6} y={4} width={40} height={49} rx={3} fill="url(#binding)" />
        <Path d="M11 5V52" stroke="#073F34" strokeWidth={2} />
        <G stroke="#EAC887" strokeWidth={0.9} fill="none">
          <Path d="M18 8H38Q38 12 42 12V45Q38 45 38 49H18Q18 45 14 45V12Q18 12 18 8Z" />
          <Path d="M28 17L31 21L36 22L36 26L39 29L36 32L36 36L31 37L28 41L25 37L20 36L20 32L17 29L20 26L20 22L25 21Z" />
          <Circle cx={28} cy={29} r={6} />
        </G>
        <Path
          d="M28 24L30 27L33 29L30 31L28 34L26 31L23 29L26 27Z M35 53H40V61L37.5 59L35 61Z"
          fill="#FFD592"
        />
      </G>
    </Svg>
  );
});

export const ReadingResume = memo(function ReadingResumeView() {
  const c = useHomeTheme();
  const tabs = useNavigation().getParent<NavigationProp<MainTabParamList>>();
  const last = useQuranProgressStore(s => s.lastRead);
  const page = useMushafReaderStore(s => s.lastReadPage);
  const pageTime = useMushafReaderStore(s => s.lastPageAt);
  const usePage = pageTime > (last?.updatedAt ?? 0) || (!last && page > 1);
  // Use the reader's local catalog. Home doesn't need a network request to resume.
  const chapter = useMemo(
    () => (last ? cachedCatalog()[last.surahNumber - 1] : undefined),
    [last],
  );
  const resume = usePage || !!(last && chapter);
  const subtitle = usePage
    ? `Mushaf  ·  Page ${page}`
    : last && chapter
    ? `${chapter.englishName}  ·  Ayah ${last.ayahNumber}`
    : 'Al-Fatihah  ·  Ayah 1';
  return (
    <MotionPressable
      style={[s.row, { backgroundColor: c.soft }]}
      accessibilityLabel={`${
        resume ? 'Continue reading' : 'Open Quran'
      }, ${subtitle}`}
      onPress={() => {
        if (usePage) {
          tabs?.navigate('QuranTab', {
            screen: 'MushafReader',
            initial: false,
            params: { initialPage: page },
          });
        } else {
          tabs?.navigate('QuranTab', {
            screen: 'SurahReader',
            initial: false,
            params: {
              surahNumber: chapter?.number ?? 1,
              ayahNumber: chapter && last ? last.ayahNumber : 1,
            },
          });
        }
      }}
    >
      <QuranCover />
      <View style={s.copy}>
        <Text style={[s.title, { color: c.ink }]}>
          {resume ? 'Continue reading' : 'Open Quran'}
        </Text>
        <Text style={[s.subtitle, { color: c.muted }]}>{subtitle}</Text>
      </View>
      <View style={s.arrow}>
        <ChevronRight color={c.accent} strokeWidth={2.2} size={18} />
      </View>
    </MotionPressable>
  );
});
const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,

    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 23,
    marginBottom: 5,
  },
  copy: { flex: 1, gap: 4 },
  title: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    fontSize: 24,
    includeFontPadding: false,
    letterSpacing: -0.5,
  },
  subtitle: { ...getFontConfig(fontFamilies.body, '500'), fontSize: 14 },
  arrow: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

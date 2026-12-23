import { matchesSurah, parseAyahReference } from '../../services/quran/search';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { ArrowLeft, Bookmark, CheckCircle2, CloudDownload, Search } from 'lucide-react-native';
import { TextInput } from '../../components/atoms/TextInput/TextInput';
import { SazdaText } from '../../components/atoms/SazdaText/SazdaText';
import { JUZ_START } from '../../data/juzBoundaries';
import type { QuranStackParamList } from '../../navigation/types';
import { useSurahCatalog } from '../../services/quran/catalog';
import type { QuranApiSurah } from '../../services/quranApi';
import { isSurahFullyOffline, readManifest } from '../../services/offlineQuran/manifest';
import {
  scheduleOfflineQuranBootstrapIfNeeded,
  useOfflineQuranDownloadStore,
} from '../../store/offlineQuranDownloadStore';
import { useQuranProgressStore } from '../../store/quranProgressStore';
import { radius } from '../../theme/radius';
import type { AppPalette } from '../../theme/useThemePalette';
import type { ResolvedScheme } from '../../theme/useThemePalette';
import { useThemePalette } from '../../theme/useThemePalette';
import { spacing } from '../../theme/spacing';

type Nav = NativeStackNavigationProp<QuranStackParamList, 'SurahList'>;
type R = RouteProp<QuranStackParamList, 'SurahList'>;

type TabKey = 'surah' | 'juz' | 'bookmarks';

export function SurahListScreen() {
  const { colors: c, scheme } = useThemePalette();
  const styles = useMemo(() => createSurahListStyles(c, scheme), [c, scheme]);

  const navigation = useNavigation<Nav>();
  const route = useRoute<R>();
  const initialTab = route.params?.initialTab ?? 'surah';
  const initialQuery = route.params?.initialQuery ?? '';

  const [tab, setTab] = useState<TabKey>(initialTab);
  const [query, setQuery] = useState(initialQuery);

  const bookmarks = useQuranProgressStore(s => s.bookmarks);
  const lastRead = useQuranProgressStore(s => s.lastRead);

  const odBootstrap = useOfflineQuranDownloadStore(s => s.bootstrap);
  const odJob = useOfflineQuranDownloadStore(s => s.job);
  const odProgress = useOfflineQuranDownloadStore(s => s.progress01);
  const odStatus = useOfflineQuranDownloadStore(s => s.statusLine);
  const odCompleted = useOfflineQuranDownloadStore(s => s.surahsCompleted);
  const odQueue = useOfflineQuranDownloadStore(s => s.queue);
  const odCurrent = useOfflineQuranDownloadStore(s => s.currentSurah);

  const { data: manifest, refetch: refetchManifest } = useQuery({
    queryKey: ['offlineQuran', 'manifest'],
    queryFn: readManifest,
    staleTime: 2000,
    refetchInterval: odJob === 'running' ? 1200 : false,
  });

  useFocusEffect(
    useCallback(() => {
      void odBootstrap();
      void refetchManifest();
      scheduleOfflineQuranBootstrapIfNeeded();
    }, [odBootstrap, refetchManifest]),
  );

  useEffect(() => {
    if (route.params?.initialTab) setTab(route.params.initialTab);
    if (route.params?.initialQuery != null) setQuery(route.params.initialQuery);
  }, [route.params?.initialTab, route.params?.initialQuery]);

  const { data: surahs, isError, refetch } = useSurahCatalog();
  const reference = parseAyahReference(query);
  const juzSearch = /^(?:para|juz)\s*(\d*)$/i.exec(query.trim());

  const surahByNumber = useMemo(() => {
    const m = new Map<number, QuranApiSurah>();
    surahs?.forEach(s => m.set(s.number, s));
    return m;
  }, [surahs]);

  const filteredSurahs = useMemo(() => surahs.filter(s => matchesSurah(s, query)), [surahs, query]);
  const juzQuery = juzSearch?.[1] ?? query.trim();
  const filteredJuz = JUZ_START.filter(j => !juzQuery || j.juz === Number(juzQuery));
  const filteredBookmarks = bookmarks.filter(b => {
    const meta = surahByNumber.get(b.surahNumber);
    return meta && matchesSurah(meta, query) && (!reference || reference.ayah === b.ayahNumber);
  });
  const emptyResults = (
    <Pressable onPress={() => setQuery('')} style={styles.empty} accessibilityRole="button">
      <SazdaText variant="bodyMedium" color="onSurfaceVariant" align="center">
        {tab === 'juz' ? 'Try a para number from 1 to 30.' : 'No match. Try a surah name or 2:255.'}
      </SazdaText>
      <SazdaText variant="bodyMedium" color="primary" align="center">Clear search</SazdaText>
    </Pressable>
  );

  const recentSurahs = useQuranProgressStore(s => s.recentSurahs);
  const openReader = (surahNumber: number, ayahNumber = 1) => {
    navigation.navigate('SurahReader', { surahNumber, ayahNumber });
  };

  const showOfflinePrep =
    tab === 'surah' &&
    (odJob === 'running' || odJob === 'paused') &&
    odCompleted < 114 &&
    odProgress < 0.999;
  const offlinePct = Math.round(Math.min(100, Math.max(0, odProgress * 100)));

  const renderSurahRow = ({ item: s }: { item: QuranApiSurah }) => {
    const bookmarked = bookmarks.some(b => b.surahNumber === s.number);
    const offlineReady = isSurahFullyOffline(manifest ?? null, s.number);
    const isDownloading = odJob === 'running' && odCurrent === s.number;
    const inQueue = odQueue.includes(s.number) && !offlineReady;
    return (
      <Pressable
        onPress={() => openReader(s.number, reference?.ayah ?? recentSurahs.find(r => r.surahNumber === s.number)?.lastReadAyah ?? 1)}
        style={({ pressed }) => [
          styles.surahCard,
          pressed && styles.pressed,
          inQueue && !isDownloading ? styles.surahQueued : null,
        ]}>
        <View style={styles.diamondWrap}>
          <View style={styles.diamond} />
          {offlineReady ? (
            <View style={styles.offlineBadge} accessibilityLabel="Available offline">
              <CheckCircle2 size={14} color={c.onPrimary} strokeWidth={2.5} />
            </View>
          ) : null}
          <SazdaText variant="titleSm" color="primary" style={styles.diamondNum}>
            {s.number}
          </SazdaText>
        </View>
        <View style={styles.surahMid}>
          <View style={styles.titleRow}>
            <SazdaText variant="headlineMedium" color="primary" style={styles.surahEn}>
              {s.englishName}
            </SazdaText>
            {bookmarked ? <Bookmark size={16} color={c.secondary} fill={c.secondary} /> : null}
          </View>
          <SazdaText variant="caption" color="onSurfaceVariant" style={styles.surahSub}>
            {reference ? `Ayah ${reference.ayah}` : [s.englishNameTranslation.toUpperCase(), `${s.numberOfAyahs} ayahs`].filter(Boolean).join(' • ')}
          </SazdaText>
        </View>
        <View style={styles.surahRight}>
          {isDownloading ? (
            <ActivityIndicator size="small" color={c.primary} />
          ) : inQueue ? (
            <CloudDownload size={22} color={c.outline} strokeWidth={2} />
          ) : null}
          <SazdaText variant="headlineMedium" color="secondary" style={styles.surahAr} rtl numberOfLines={1}>
            {shortArabic(s.name)}
          </SazdaText>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.headerBlock}>
        <View style={styles.heroTitleRow}>
          <Pressable onPress={() => navigation.goBack()} style={styles.backHit} accessibilityLabel="Go back">
            <ArrowLeft size={22} color={c.primary} strokeWidth={2} />
          </Pressable>
          <View style={styles.heroTitleTexts}>
            <SazdaText variant="headlineLarge" color="primary" style={styles.heroLine1}>
              Explore the
            </SazdaText>
            <SazdaText variant="headlineLarge" color="secondary" style={styles.heroLine2}>
              Holy Quran
            </SazdaText>
          </View>
        </View>
        <TextInput
          value={query}
          onChangeText={value => {
            setQuery(value);
            if (/^(?:para|juz)/i.test(value.trim())) setTab('juz');
            else if (value.includes(':') && tab === 'juz') setTab('surah');
          }}
          returnKeyType="search"
          onSubmitEditing={() => { if (reference && tab === 'surah') openReader(reference.surah,reference.ayah); }}
          placeholder={tab === 'juz' ? 'Para number (1–30)' : 'Surah name, number or 2:255'}
          left={<Search size={18} color={c.onSurfaceVariant} strokeWidth={2} />}
          containerStyle={styles.search}
        />
      </View>

      <View style={styles.tabs}>
        {(['surah', 'juz', 'bookmarks'] as const).map(t => (
          <Pressable
            key={t}
            accessibilityRole="tab"
            accessibilityState={{selected: tab === t}}
            onPress={() => setTab(t)}
            style={[styles.tab, tab === t && styles.tabOn]}>
            <SazdaText
              variant="caption"
              color={tab === t ? 'onPrimaryContainer' : 'onSurfaceVariant'}
              style={styles.tabText}>
              {t === 'surah' ? 'Surah' : t === 'juz' ? 'Para (Juz)' : 'Bookmarks'}
            </SazdaText>
          </Pressable>
        ))}
      </View>

      {tab === 'surah' && (
        <>
          {isError && (
            <Pressable onPress={() => refetch()} style={styles.errorBox}>
              <SazdaText variant="bodyMedium" color="onSurfaceVariant" align="center">
                Catalog offline. Saved chapters are marked ✓. Tap to retry.
              </SazdaText>
            </Pressable>
          )}
            <FlatList
              data={filteredSurahs}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={emptyResults}
              keyExtractor={s => String(s.number)}
              renderItem={renderSurahRow}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              initialNumToRender={14}
              maxToRenderPerBatch={12}
              windowSize={7}
              extraData={{ manifest, odJob, odCurrent, odQueue }}
              ListHeaderComponent={
                showOfflinePrep ? (
                  <View style={styles.offlineBanner}>
                    <View style={styles.offlineBannerTop}>
                      <CloudDownload size={20} color={c.primary} strokeWidth={2} />
                      <SazdaText variant="bodyMedium" color="primary" style={styles.offlineBannerText}>
                        Preparing Quran for offline use… {offlinePct}%
                      </SazdaText>
                    </View>
                    {odStatus ? (
                      <SazdaText variant="caption" color="onSurfaceVariant" numberOfLines={2}>
                        {odStatus}
                      </SazdaText>
                    ) : null}
                    <View style={styles.offlineTrack}>
                      <View style={[styles.offlineFill, { width: `${offlinePct}%` }]} />
                    </View>
                  </View>
                ) : undefined
              }
              ListFooterComponent={
                lastRead && !query.trim() ? (
                  <View style={styles.resumeBanner}>
                    <SazdaText variant="headlineMedium" color="onPrimaryContainer">
                      Continue Reading
                    </SazdaText>
                    <SazdaText variant="bodyMedium" color="onPrimaryContainer" style={styles.resumeSub}>
                      You were reading{' '}
                      {surahByNumber.get(lastRead.surahNumber)?.englishName ?? 'Surah'}, Ayah{' '}
                      {lastRead.ayahNumber}
                    </SazdaText>
                    <Pressable
                      onPress={() => openReader(lastRead.surahNumber, lastRead.ayahNumber)}
                      style={styles.resumeBtn}>
                      <SazdaText variant="bodyMedium" color="onSecondaryContainer" style={styles.resumeBtnText}>
                        Resume Now
                      </SazdaText>
                    </Pressable>
                  </View>
                ) : undefined
              }
            />
        </>
      )}

      {tab === 'juz' && (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.juzGrid} showsVerticalScrollIndicator={false}>
          <View style={styles.juzWrap}>
            {!filteredJuz.length && emptyResults}
            {filteredJuz.map(j => (
              <Pressable
                key={j.juz}
                onPress={() => openReader(j.surah, j.ayah)}
                style={({ pressed }) => [styles.juzCell, pressed && styles.pressed]}>
                <SazdaText variant="headlineMedium" color="primary">
                  {j.juz}
                </SazdaText>
                <SazdaText variant="caption" color="onSurfaceVariant">
                  Para
                </SazdaText>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      )}

      {tab === 'bookmarks' && (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.bookmarksContent}>
          {filteredBookmarks.length === 0 && query.trim() ? emptyResults : bookmarks.length === 0 ? (
            <SazdaText variant="bodyMedium" color="onSurfaceVariant" align="center" style={styles.empty}>
              No bookmarks yet. Tap the bookmark icon next to an ayah to save it here.
            </SazdaText>
          ) : (
            filteredBookmarks.map(b => {
              const s = surahByNumber.get(b.surahNumber);
              return (
                <Pressable
                  key={`${b.surahNumber}-${b.ayahNumber}`}
                  onPress={() => openReader(b.surahNumber, b.ayahNumber)}
                  style={({ pressed }) => [styles.surahCard, pressed && styles.pressed]}>
                  <View style={styles.surahMid}>
                    <SazdaText variant="headlineMedium" color="primary">
                      {s?.englishName ?? `Surah ${b.surahNumber}`}
                    </SazdaText>
                    <SazdaText variant="caption" color="onSurfaceVariant">
                      Ayah {b.ayahNumber}
                    </SazdaText>
                  </View>
                  <Bookmark size={22} color={c.secondary} fill={c.secondary} />
                </Pressable>
              );
            })
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function shortArabic(fullName: string) {
  const p = fullName.trim().split(/\s+/);
  return p.length > 1 ? p[p.length - 1] : fullName;
}

function createSurahListStyles(c: AppPalette, scheme: ResolvedScheme) {
  return StyleSheet.create({
  safe: { flex: 1, backgroundColor: c.surface },
  headerBlock: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    gap: spacing.sm + 2,
    marginBottom: spacing.sm,
  },
  heroTitleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  heroTitleTexts: {
    flex: 1,
    minWidth: 0,
    paddingTop: 2,
  },
  backHit: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 2,
  },
  heroLine1: {
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: -0.4,
    fontWeight: '800',
  },
  heroLine2: {
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: -0.4,
    fontWeight: '800',
    marginTop: -2,
  },
  search: {
    minHeight: 44,
    borderRadius: radius.md + 4,
    paddingVertical: 2,
  },
  tabs: {
    flexDirection: 'row',
    gap: 4,
    marginHorizontal: spacing.lg,
    padding: 3,
    borderRadius: radius.md + 4,
    backgroundColor: c.surfaceContainerLow,
    marginBottom: spacing.sm,
  },
  tab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: radius.md - 2,
    alignItems: 'center',
  },
  tabOn: {
    backgroundColor: c.primaryContainer,
    shadowColor: 'rgba(0,0,0,0.1)',
    shadowOpacity: 1,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  tabText: { fontWeight: '700', fontSize: 12 },
  loader: { marginTop: spacing.xl },
  errorBox: { padding: spacing.xl },
  listContent: { paddingHorizontal: spacing.lg, paddingBottom: spacing.x3xl, gap: spacing.md },
  surahCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: c.surfaceContainerLowest,
    borderRadius: radius.md,
    gap: spacing.lg,
    shadowColor: 'rgba(6, 78, 59, 0.06)',
    shadowOpacity: 1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  diamondWrap: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  offlineBadge: {
    position: 'absolute',
    top: -2,
    left: -2,
    zIndex: 2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: c.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  surahRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    maxWidth: '44%',
    justifyContent: 'flex-end',
  },
  surahQueued: { opacity: 0.78 },
  offlineBanner: {
    marginBottom: spacing.md,
    backgroundColor: scheme === 'dark' ? 'rgba(142,207,178,0.12)' : 'rgba(142, 207, 178, 0.28)',
    borderRadius: radius.md + 6,
    padding: spacing.md,
    gap: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,53,39,0.12)',
  },
  offlineBannerTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  offlineBannerText: { flex: 1, fontWeight: '600' },
  offlineTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(0,53,39,0.12)',
    overflow: 'hidden',
  },
  offlineFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: c.primary,
  },
  diamond: {
    position: 'absolute',
    width: 36,
    height: 36,
    backgroundColor: c.surfaceContainerHighest,
    borderRadius: 8,
    transform: [{ rotate: '45deg' }],
  },
  diamondNum: { fontWeight: '800', zIndex: 1 },
  surahMid: { flex: 1, minWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  surahEn: { fontSize: 18 },
  surahSub: { fontSize: 11, letterSpacing: 1, marginTop: 4, opacity: 0.75 },
  surahAr: { fontSize: 22, maxWidth: '30%' },
  pressed: { opacity: 0.92 },
  resumeBanner: {
    marginTop: spacing.xl,
    backgroundColor: c.primaryContainer,
    borderRadius: radius.xl,
    padding: spacing.xl,
    overflow: 'hidden',
  },
  resumeSub: { marginTop: spacing.sm, marginBottom: spacing.lg, opacity: 0.95 },
  resumeBtn: {
    alignSelf: 'flex-start',
    backgroundColor: c.secondaryContainer,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.full,
  },
  resumeBtnText: { fontWeight: '700' },
  juzGrid: { paddingHorizontal: spacing.lg, paddingBottom: spacing.x3xl },
  juzWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  juzCell: {
    width: '30%',
    minWidth: 100,
    flexGrow: 1,
    aspectRatio: 1,
    maxWidth: '47%',
    backgroundColor: c.surfaceContainerLow,
    borderRadius: radius.md + 8,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
  },
  bookmarksContent: { paddingHorizontal: spacing.lg, paddingBottom: spacing.x3xl, gap: spacing.md },
  empty: { marginTop: spacing.xl, paddingHorizontal: spacing.lg },
});
}


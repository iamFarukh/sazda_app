import { memo, useEffect, useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  Easing,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import {
  ChevronDown,
  Headphones,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react-native';
import { motion } from '../../../theme/motion';
import { getFontConfig, fontFamilies } from '../../../theme/typography';
import { useQuranProgressStore } from '../../../store/quranProgressStore';
import { sanctuary as night } from '../../home/homeTheme';
import { spacing } from '../../../theme/spacing';
import { radius } from '../../../theme/radius';
import { useQuranAudioStore } from '../../../store/quranAudioStore';

function fmt(sec: number) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

// Only the tracks subscribe to playback ticks. A long passage never has
// to re-render as the recitation clock advances.
function Timeline({ mini = false }: { mini?: boolean }) {
  const progress = useQuranAudioStore(s => s.progressSec);
  const duration = useQuranAudioStore(s => s.durationSec);
  const fraction =
    duration > 0 ? Math.max(0, Math.min(1, progress / duration)) : 0;
  return (
    <>
      <View style={mini ? styles.miniProgressBg : styles.track}>
        <View style={[styles.fill, { transform: [{ scaleX: fraction }] }]} />
      </View>
      {!mini && (
        <View style={styles.timeRow}>
          <Text style={[styles.time, { color: night.ink }]}>
            {fmt(progress)}
          </Text>
          <Text style={[styles.time, { color: night.muted }]}>
            {fmt(duration)}
          </Text>
        </View>
      )}
    </>
  );
}
type Props = {
  /** Height of the reader content container (below header). */
  containerHeight: number;
};

/**
 * Reader-contained mini + expandable full player.
 * - NOT global overlay
 * - Sits above the tab bar within the screen layout
 * - Expands smoothly from the mini card
 */
export const ReaderAudioPlayerSheet = memo(function AudioSheetView({
  containerHeight,
}: Props) {
  const reduced = useReducedMotion();
  const showTranslation = useQuranProgressStore(st => st.showTranslation);
  const error = useQuranAudioStore(s => s.error);
  const canPrev = useQuranAudioStore(s => s.queueIndex > 0);
  const canNext = useQuranAudioStore(
    s => s.queueIndex >= 0 && s.queueIndex < s.queue.length - 1,
  );
  const H = Math.max(1, containerHeight);

  const audioUrl = useQuranAudioStore(s => s.audioUrl);
  const surah = useQuranAudioStore(s => s.currentSurahEnglishName);
  const ayah = useQuranAudioStore(s => s.currentAyahNumber);
  const arabic = useQuranAudioStore(s => s.currentArabic);
  const translation = useQuranAudioStore(s => s.currentTranslation);
  const isPlaying = useQuranAudioStore(s => s.isPlaying);
  const isLoading = useQuranAudioStore(s => s.isLoading);

  const toggle = useQuranAudioStore(s => s.togglePlayPause);
  const stop = useQuranAudioStore(s => s.stop);
  const next = useQuranAudioStore(s => s.next);
  const prev = useQuranAudioStore(s => s.prev);

  // Expansion progress (UI thread)
  const expanded = useSharedValue(0);
  const setExpanded = (v: boolean) => {
    const dest = v ? 1 : 0;
    expanded.value = reduced
      ? dest
      : withTiming(dest, {
          duration: v ? 420 : 330,
          easing: Easing.bezier(...motion.soft),
        });
  };

  // Reset to collapsed when audio stops.
  useEffect(() => {
    if (!audioUrl) {
      expanded.value = 0;
    }
  }, [audioUrl, expanded]);

  const MINI_H = 72;

  const collapsedY = Math.max(0, H - MINI_H);

  const sheetStyle = useAnimatedStyle(() => {
    const ty = interpolate(
      expanded.value,
      [0, 1],
      [collapsedY, 0],
      Extrapolation.CLAMP,
    );
    const br = interpolate(
      expanded.value,
      [0, 1],
      [radius.xl, 0],
      Extrapolation.CLAMP,
    );
    return {
      transform: [{ translateY: ty }],
      borderRadius: br,
    };
  });

  const miniOpacity = useAnimatedStyle(() => ({
    opacity: interpolate(
      expanded.value,
      [0, 0.35],
      [1, 0],
      Extrapolation.CLAMP,
    ),
    pointerEvents: expanded.value > 0.1 ? 'none' : 'auto',
  }));
  const fullOpacity = useAnimatedStyle(() => ({
    opacity: interpolate(
      expanded.value,
      [0.25, 1],
      [0, 1],
      Extrapolation.CLAMP,
    ),
    pointerEvents: expanded.value > 0.5 ? 'auto' : 'none',
  }));

  // Swipe-down to collapse (only when expanded)
  const pan = useMemo(() => {
    return Gesture.Pan()
      .enabled(true)
      .onEnd(e => {
        'worklet';
        if (expanded.value < 0.8) return;
        if (e.translationY > 70 || e.velocityY > 900) {
          expanded.value = reduced
            ? 0
            : withTiming(0, {
                duration: 330,
                easing: Easing.bezier(...motion.soft),
              });
        }
      });
  }, [expanded, reduced]);

  if (!audioUrl) return null;

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[styles.sheet, sheetStyle]}>
        {/* Mini */}
        <Animated.View style={[styles.miniWrap, miniOpacity]}>
          <Pressable
            onPress={() => setExpanded(true)}
            style={[styles.mini]}
            accessibilityLabel="Open audio player"
          >
            <View style={styles.miniLeft}>
              <View style={[styles.thumb, { backgroundColor: night.soft }]}>
                <Headphones size={18} color="#fff" strokeWidth={2.2} />
              </View>
              <View style={styles.miniMeta}>
                <Text
                  style={[styles.miniTitle, { color: night.ink }]}
                  numberOfLines={1}
                >
                  {error ? 'Retry audio' : isLoading ? 'Loading…' : surah}
                </Text>
                <Text
                  style={[styles.miniSub, { color: night.muted }]}
                  numberOfLines={1}
                >
                  {error ? 'Check connection' : `Alafasy · Ayah ${ayah}`}
                </Text>
              </View>
            </View>
            <View style={styles.miniControls}>
              <Pressable
                onPress={e => {
                  e.stopPropagation();
                  prev();
                }}
                style={styles.iconHit}
                disabled={!canPrev}
                accessibilityLabel="Previous ayah"
              >
                <SkipBack
                  opacity={canPrev ? 1 : 0.35}
                  size={20}
                  color="#fff"
                  strokeWidth={2.2}
                />
              </Pressable>
              <Pressable
                onPress={e => {
                  e.stopPropagation();
                  toggle();
                }}
                disabled={isLoading}
                style={[styles.miniPlayBtn, { backgroundColor: night.accent }]}
                accessibilityLabel={
                  error ? 'Retry audio' : isPlaying ? 'Pause' : 'Play'
                }
              >
                {isLoading ? (
                  <ActivityIndicator size="small" color={night.paper} />
                ) : isPlaying ? (
                  <Pause size={18} color="#241a00" strokeWidth={2.5} />
                ) : (
                  <Play size={18} color="#241a00" strokeWidth={2.5} />
                )}
              </Pressable>
              <Pressable
                onPress={e => {
                  e.stopPropagation();
                  next();
                }}
                style={styles.iconHit}
                disabled={!canNext}
                accessibilityLabel="Next ayah"
              >
                <SkipForward
                  opacity={canNext ? 1 : 0.35}
                  size={20}
                  color="#fff"
                  strokeWidth={2.2}
                />
              </Pressable>
              <Pressable
                onPress={e => {
                  e.stopPropagation();
                  stop();
                }}
                style={styles.iconHit}
                accessibilityLabel="Close audio"
              >
                <X size={18} color="rgba(255,255,255,0.55)" strokeWidth={2.2} />
              </Pressable>
            </View>
            <Timeline mini />
          </Pressable>
        </Animated.View>

        {/* Full */}
        <Animated.View style={[styles.full, fullOpacity]}>
          <GestureDetector gesture={pan}>
            <View style={[styles.fullHeader, { paddingTop: spacing.md }]}>
              <Pressable
                onPress={() => setExpanded(false)}
                style={[styles.hBtn, { backgroundColor: night.soft }]}
                accessibilityLabel="Collapse player"
              >
                <ChevronDown size={22} color="#fff" strokeWidth={2.5} />
              </Pressable>
              <View style={styles.headerCenter}>
                <Text
                  style={[styles.headerTitle, { color: night.ink }]}
                  numberOfLines={1}
                >
                  {surah ? `Surah ${surah}` : 'Surah'}
                </Text>
                <Text
                  style={[styles.headerSub, { color: night.muted }]}
                  numberOfLines={1}
                >
                  Mishary Rashid Alafasy {ayah ? `• Ayah ${ayah}` : ''}
                </Text>
              </View>
              <Pressable
                onPress={() => stop()}
                style={[styles.hBtn, { backgroundColor: night.soft }]}
                accessibilityLabel="Stop audio"
              >
                <X size={20} color="#fff" strokeWidth={2.4} />
              </Pressable>
            </View>
          </GestureDetector>
          <ScrollView
            key={ayah}
            style={styles.bodyScroll}
            contentContainerStyle={styles.fullBody}
          >
            <Text style={styles.arabic} accessibilityLanguage="ar">
              {arabic ?? ''}
            </Text>
            {showTranslation && translation ? (
              <Text style={[styles.translation, { color: night.muted }]}>
                {translation}
              </Text>
            ) : null}
          </ScrollView>

          <View style={styles.fullFooter}>
            {error && (
              <Text accessibilityLiveRegion="polite" style={styles.error}>
                {error}
              </Text>
            )}
            <Timeline />
            <View style={styles.ctrlRow}>
              <Pressable
                onPress={() => prev()}
                style={[styles.ctrlBtn, { backgroundColor: night.soft }]}
                disabled={!canPrev}
                accessibilityLabel="Previous ayah"
              >
                <SkipBack
                  opacity={canPrev ? 1 : 0.35}
                  size={22}
                  color="#fff"
                  strokeWidth={2.2}
                />
              </Pressable>
              <Pressable
                onPress={() => toggle()}
                disabled={isLoading}
                style={[styles.playBtn, { backgroundColor: night.accent }]}
                accessibilityLabel={
                  error ? 'Retry audio' : isPlaying ? 'Pause' : 'Play'
                }
              >
                {isLoading ? (
                  <ActivityIndicator color={night.paper} />
                ) : isPlaying ? (
                  <Pause size={32} color="#241a00" strokeWidth={2.2} />
                ) : (
                  <Play size={32} color="#241a00" strokeWidth={2.2} />
                )}
              </Pressable>
              <Pressable
                onPress={() => next()}
                style={[styles.ctrlBtn, { backgroundColor: night.soft }]}
                disabled={!canNext}
                accessibilityLabel="Next ayah"
              >
                <SkipForward
                  opacity={canNext ? 1 : 0.35}
                  size={22}
                  color="#fff"
                  strokeWidth={2.2}
                />
              </Pressable>
            </View>
          </View>
        </Animated.View>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  error: { color: '#fff', textAlign: 'center' },
  sheet: {
    backgroundColor: night.paper,
    borderColor: night.soft,
    bottom: 0,
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    // Must sit above the tab bar
    zIndex: 120,
    elevation: 5,
  },
  miniWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    paddingTop: 6,
    paddingHorizontal: spacing.md,
    zIndex: 2,
  },
  mini: {
    borderColor: 'transparent',
    height: 66,
    borderRadius: radius.xl,
    paddingHorizontal: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
    overflow: 'hidden',
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  miniLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingRight: 164,
  },
  thumb: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniMeta: { flex: 1, minWidth: 0 },
  miniTitle: { ...getFontConfig(fontFamilies.body, '700'), fontSize: 14 },
  miniSub: {
    marginTop: 3,
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 11,
  },
  miniControls: {
    position: 'absolute',
    right: 2,
    top: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconHit: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniPlayBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniProgressBg: {
    backgroundColor: night.soft,
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
  },

  full: {
    ...StyleSheet.absoluteFill,
    zIndex: 1,
  },
  fullHeader: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  hBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: { flex: 1, minWidth: 0, alignItems: 'center' },
  headerTitle: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    fontSize: 22,
    includeFontPadding: false,
  },
  headerSub: {
    marginTop: 2,
    fontWeight: '700',
    fontSize: 11,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  bodyScroll: { flex: 1 },
  fullBody: {
    flexGrow: 1,
    paddingVertical: 18,
    paddingHorizontal: spacing.xl,
    justifyContent: 'center',
    alignItems: 'center',
  },
  arabic: {
    ...getFontConfig(fontFamilies.arabic, '400'),
    writingDirection: 'rtl',
    color: night.ink,
    fontSize: 32,
    lineHeight: 62,
    textAlign: 'center',
  },
  translation: {
    ...getFontConfig(fontFamilies.body, '500'),
    marginTop: spacing.md,
    fontSize: 16,
    lineHeight: 26,
    textAlign: 'center',
  },
  fullFooter: { paddingHorizontal: spacing.xl, paddingVertical: 16 },
  track: {
    backgroundColor: night.soft,
    height: 6,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    backgroundColor: night.accent,
    transformOrigin: 'left',
  },
  timeRow: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  time: { fontWeight: '800', fontSize: 12 },
  ctrlRow: {
    marginTop: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ctrlBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 10 },
    elevation: 5,
  },
});

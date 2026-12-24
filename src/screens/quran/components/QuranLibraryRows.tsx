import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Bookmark, History } from 'lucide-react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { MotionPressable } from '../../../components/atoms/MotionPressable';
import { fontFamilies, getFontConfig } from '../../../theme/typography';
import { useHomeTheme } from '../../home/homeTheme';
import { sections, type ReadingRow, type Section } from '../quranLibrary';

const tabTransition = {
  transitionProperty: 'color',
  transitionDuration: 180,
} as const;
const body = getFontConfig(fontFamilies.body, '600');
const tabLabels: Record<Section, string> = {
  Surahs: 'Surah',
  Juz: 'Para (Juz)',
  Recent: 'Recent',
  Saved: 'Bookmarks',
};

// The screen owns the underline's fractional position so a swipe can drive it.
export function LibraryTabs({
  active,
  position,
  select,
  measure,
}: {
  active: Section;
  position: SharedValue<number>;
  select: (tab: Section) => void;
  measure: (height: number) => void;
}) {
  const c = useHomeTheme();
  const reduced = useReducedMotion();
  const width = useSharedValue(0);
  const glide = useAnimatedStyle(() => ({
    transform: [
      { translateX: (width.value * position.value) / sections.length },
    ],
  }));
  return (
    <View
      onLayout={e => measure(e.nativeEvent.layout.height)}
      style={[s.tabs, { backgroundColor: c.paper, borderColor: c.line }]}
    >
      <View
        style={s.rail}
        onLayout={e => {
          width.value = e.nativeEvent.layout.width;
        }}
      >
        {sections.map(tab => (
          <Pressable
            key={tab}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === active }}
            accessibilityLabel={tabLabels[tab]}
            onPress={() => select(tab)}
            style={s.tab}
          >
            <Animated.Text
              numberOfLines={2}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.3}
              style={[
                s.tabName,
                !reduced && tabTransition,
                { color: tab === active ? c.accent : c.muted },
              ]}
            >
              {tabLabels[tab]}
            </Animated.Text>
          </Pressable>
        ))}
        <Animated.View pointerEvents="none" style={[s.mover, glide]}>
          <View style={[s.indicator, { backgroundColor: c.accent }]} />
        </Animated.View>
      </View>
    </View>
  );
}

export const LibraryRow = memo(function LibraryRowView({
  item,
  open,
}: {
  item: ReadingRow;
  open: (s: number, a: number) => void;
}) {
  const c = useHomeTheme();
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [s.wrap, pressed && { backgroundColor: c.soft }]}
      accessibilityLabel={`${item.title}, ${item.detail}. Open surah ${
        item.surah
      }, ayah ${item.ayah}${item.saved ? ', bookmarked' : ''}`}
      onPress={() => open(item.surah, item.ayah)}
    >
      <View style={[s.row, { borderColor: c.line }]}>
        <View style={s.medallion}>
          <View
            style={[
              s.square,
              { borderColor: c.gold, backgroundColor: c.ivory },
            ]}
          />
          <View
            style={[
              s.square,
              s.rotated,
              { borderColor: c.gold, backgroundColor: c.ivory },
            ]}
          />
          <Text
            style={[s.number, { color: c.gold }]}
            maxFontSizeMultiplier={1.18}
          >
            {item.number}
          </Text>
        </View>
        <View style={s.copy}>
          <View style={s.label}>
            <Text style={[s.title, { color: c.ink }]}>{item.title}</Text>
            {item.saved && (
              <Bookmark size={13} fill={c.accent} color={c.accent} />
            )}
          </View>
          <Text style={[s.detail, { color: c.muted }]}>{item.detail}</Text>
        </View>
        {!!item.arabic && (
          <Text
            style={[s.arabic, { color: c.accent }]}
            maxFontSizeMultiplier={1.4}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {item.arabic}
          </Text>
        )}
      </View>
    </Pressable>
  );
});

const ignore = () => {};

// A screenful of a neighbouring section, shown beside the list during a swipe.
export const PeekRows = memo(function PeekRowsView({
  section,
  rows,
}: {
  section: Section;
  rows: readonly ReadingRow[];
}) {
  const c = useHomeTheme();
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ backgroundColor: c.paper }}
    >
      {rows.length ? (
        rows
          .slice(0, 10)
          .map(item => <LibraryRow key={item.key} item={item} open={ignore} />)
      ) : (
        <EmptySection active={section} reset={ignore} />
      )}
    </View>
  );
});

export function EmptySection({
  active,
  reset,
}: {
  active: Section;
  reset: () => void;
}) {
  const c = useHomeTheme();
  const saved = active === 'Saved';
  const Icon = saved ? Bookmark : History;
  return (
    <View style={s.empty}>
      <Icon color={c.gold} size={26} strokeWidth={1.6} />
      <Text style={[s.emptyTitle, { color: c.ink }]}>
        {saved ? 'No bookmarks yet' : 'No reading history yet'}
      </Text>
      <Text style={[s.help, { color: c.muted }]}>
        {saved
          ? 'Tap the bookmark icon next to an ayah to save it here.'
          : 'Open a surah to start reading. You’ll find it here next time.'}
      </Text>
      <MotionPressable
        onPress={reset}
        style={[s.browse, { backgroundColor: c.soft }]}
      >
        <Text style={[s.tabName, { color: c.accent }]}>Browse surahs</Text>
      </MotionPressable>
    </View>
  );
}

const s = StyleSheet.create({
  tabs: { paddingHorizontal: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  rail: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
    paddingHorizontal: 3,
  },
  tabName: {
    ...getFontConfig(fontFamilies.body, '700'),
    textAlign: 'center',
    fontSize: 15,
    letterSpacing: -0.25,
  },
  mover: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    width: '25%',
    alignItems: 'center',
  },
  indicator: { height: 3, width: '58%', borderRadius: 4 },
  wrap: {
    width: '100%',
    maxWidth: 660,
    alignSelf: 'center',
    paddingHorizontal: 20,
  },
  row: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
    minHeight: 82,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  medallion: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
    height: 44,
  },
  square: {
    width: 29,
    height: 29,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    position: 'absolute',
  },
  rotated: { transform: [{ rotate: '45deg' }] },
  number: {
    ...getFontConfig(fontFamilies.headline, '800'),
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  copy: { flex: 1, gap: 4 },
  label: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  title: {
    ...getFontConfig(fontFamilies.headline, '800'),
    fontSize: 17,
    letterSpacing: -0.35,
    flexShrink: 1,
  },
  detail: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 13,
    lineHeight: 19,
  },
  arabic: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    fontSize: 25,
    maxWidth: '32%',
    textAlign: 'right',
    writingDirection: 'rtl',
    includeFontPadding: false,
  },
  empty: {
    paddingHorizontal: 30,
    paddingVertical: 32,
    gap: 10,
    alignItems: 'center',
  },
  emptyTitle: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    fontSize: 25,
    textAlign: 'center',
    includeFontPadding: false,
  },
  help: {
    ...body,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    maxWidth: 290,
  },
  browse: {
    minHeight: 46,
    paddingHorizontal: 18,
    borderRadius: 24,
    justifyContent: 'center',
    marginTop: 8,
  },
});

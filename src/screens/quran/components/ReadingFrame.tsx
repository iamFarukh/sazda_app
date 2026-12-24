import { useState, type ReactNode } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RotateCw,
} from 'lucide-react-native';
import Svg, { Path, Circle } from 'react-native-svg';
import { FocusedStatusBar } from '../../../components/atoms/FocusedStatusBar';
import { MotionPressable } from '../../../components/atoms/MotionPressable';
import { getFontConfig, fontFamilies } from '../../../theme/typography';
import { hapticLight } from '../../../utils/appHaptics';
import type { SurahReaderColors as Colors } from '../../../services/quran/surahReaderAppearance';
export { TranslationSwitch, TranslationText } from './TranslationControl';
import { sanctuary as night } from '../../home/homeTheme';
import { ReaderSheet } from './ReaderSheet';
import { readerSky } from './SurahOpening';

type FrameProps = {
  mode: 'mushaf' | 'tafsir';
  colors: Colors;
  subtitle: string;
  saved: boolean;
  toggleSave: () => void;
  back: () => void;
  current: number;
  count: number;
  jump: (n: number) => void;
  footer: ReactNode;
  children: ReactNode;
};

export function ReadingFrame({
  mode,
  colors: c,
  subtitle,
  saved,
  toggleSave,
  back,
  current,
  count,
  jump,
  footer,
  children,
}: FrameProps) {
  const insets = useSafeAreaInsets();
  const [sheet, setSheet] = useState<'jump' | 'appearance' | null>(null);
  const book = mode === 'mushaf';
  const unit = book ? 'page' : 'ayah';
  const title = book ? 'Mushaf' : 'Tafseer';
  return (
    <View style={[s.screen, { backgroundColor: c.paper }]}>
      <FocusedStatusBar barStyle="light-content" />
      <View
        style={[
          s.top,
          {
            paddingTop: insets.top + 4,
            paddingHorizontal: Math.max(10, insets.left, insets.right),
          },
        ]}
      >
        <MotionPressable accessibilityLabel="Back" style={s.hit} onPress={back}>
          <ArrowLeft size={23} color={night.ink} />
        </MotionPressable>
        <MotionPressable
          style={s.selector}
          onPress={() => setSheet('jump')}
          accessibilityLabel={`${title}, ${subtitle}. Go to ${unit}`}
        >
          <View style={s.titleRow}>
            <Text maxFontSizeMultiplier={1.25} style={s.title}>
              {title}
            </Text>
            <ChevronDown size={16} color={night.accent} />
          </View>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            maxFontSizeMultiplier={1.3}
            style={s.subtitle}
            accessibilityLiveRegion="polite"
          >
            {subtitle}
          </Text>
        </MotionPressable>
        <MotionPressable
          style={s.hit}
          accessibilityLabel={`${
            saved ? 'Remove bookmark for' : 'Bookmark'
          } ${unit} ${current}`}
          accessibilityState={{ selected: saved }}
          onPress={() => {
            toggleSave();
            hapticLight();
          }}
        >
          <Bookmark
            size={21}
            color={saved ? night.accent : night.ink}
            fill={saved ? night.accent : 'transparent'}
          />
        </MotionPressable>
        <MotionPressable
          style={[s.hit, s.prefs]}
          accessibilityLabel="Reading preferences"
          onPress={() => setSheet('appearance')}
        >
          <Text style={s.aa} maxFontSizeMultiplier={1.2}>
            Aa
          </Text>
        </MotionPressable>
      </View>
      <View
        style={[
          s.viewport,
          { marginHorizontal: Math.max(insets.left, insets.right) },
        ]}
      >
        {children}
      </View>
      <View
        style={[
          s.bottom,
          {
            borderColor: c.line,
            paddingHorizontal: Math.max(10, insets.left, insets.right),
          },
        ]}
      >
        <MotionPressable
          style={s.hit}
          accessibilityLabel={`Previous ${unit}`}
          accessibilityState={{ disabled: current <= 1 }}
          disabled={current <= 1}
          onPress={() => jump(current - 1)}
        >
          <ChevronLeft size={25} color={current <= 1 ? c.line : c.accent} />
        </MotionPressable>
        {footer}
        <MotionPressable
          style={s.hit}
          accessibilityLabel={`Next ${unit}`}
          accessibilityState={{ disabled: current >= count }}
          disabled={current >= count}
          onPress={() => jump(current + 1)}
        >
          <ChevronRight
            size={25}
            color={current >= count ? c.line : c.accent}
          />
        </MotionPressable>
      </View>
      {sheet && (
        <ReaderSheet
          mode={mode}
          page={sheet}
          colors={c}
          current={current}
          count={count}
          jump={jump}
          close={() => setSheet(null)}
        />
      )}
    </View>
  );
}

function Ornament({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Path
        d="M12 1 15.2 4.2H19.8V8.8L23 12 19.8 15.2V19.8H15.2L12 23 8.8 19.8H4.2V15.2L1 12 4.2 8.8V4.2H8.8Z"
        fill="none"
        stroke={color}
        strokeWidth={1.2}
      />
      <Path
        d="M12 4Q13 11 20 12Q13 13 12 20Q11 13 4 12Q11 11 12 4"
        fill={color}
      />
      <Circle
        cx={12}
        cy={12}
        r={5.5}
        stroke={color}
        strokeWidth={0.7}
        fill="none"
      />
    </Svg>
  );
}

export function ReadingHeading({
  colors: c,
  title,
  detail,
  arabic = false,
}: {
  colors: Colors;
  title: string;
  detail: string;
  arabic?: boolean;
}) {
  return (
    <View style={s.heading}>
      <View style={s.band}>
        <View style={[s.rule, { borderColor: c.trim }]} />
        <Ornament color={c.gold} />
        <Text
          accessibilityRole="header"
          accessibilityLanguage={arabic ? 'ar' : 'en'}
          style={[s.chapter, arabic && s.arabicTitle, { color: c.ink }]}
        >
          {title}
        </Text>
        <Ornament color={c.gold} />
        <View style={[s.rule, { borderColor: c.trim }]} />
      </View>
      <Text style={[s.detail, { color: c.gold }]}>{detail}</Text>
    </View>
  );
}

export function ReadingState({
  colors: c,
  label,
  retry,
}: {
  colors: Colors;
  label: string;
  retry?: () => void;
}) {
  return retry ? (
    <MotionPressable
      style={s.retry}
      onPress={retry}
      accessibilityLabel={`Retry loading ${label}`}
    >
      <RotateCw color={c.accent} size={18} />
      <Text style={[s.notice, { color: c.accent }]}>
        Couldn’t load {label}. Tap to retry.
      </Text>
    </MotionPressable>
  ) : (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Loading ${label}`}
      style={s.lines}
    >
      <View style={[s.line, { backgroundColor: c.line }]} />
      <View style={[s.line, s.short, { backgroundColor: c.line }]} />
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1 },
  top: {
    backgroundColor: readerSky,
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 12,
    gap: 4,
  },
  hit: {
    height: 44,
    width: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prefs: { backgroundColor: night.soft },
  aa: {
    ...getFontConfig(fontFamilies.body, '700'),
    fontSize: 17,
    color: night.accent,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  selector: {
    flex: 1,
    minHeight: 52,
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingHorizontal: 4,
  },
  title: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    fontSize: 26,
    lineHeight: 33,
    includeFontPadding: false,
    color: night.ink,
  },
  subtitle: {
    ...getFontConfig(fontFamilies.body, '600'),
    fontSize: 13,
    color: night.muted,
  },
  viewport: { flex: 1, overflow: 'hidden' },
  bottom: {
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 9,
    alignItems: 'center',
  },
  heading: { gap: 2, marginVertical: 16 },
  band: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  rule: {
    flexGrow: 1,
    borderTopWidth: 1,
    borderBottomWidth: StyleSheet.hairlineWidth,
    height: 4,
  },
  chapter: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    fontSize: 26,
    flexShrink: 1,
    textAlign: 'center',
    includeFontPadding: false,
  },
  arabicTitle: { fontSize: 32, writingDirection: 'rtl' },
  detail: {
    ...getFontConfig(fontFamilies.body, '600'),
    fontSize: 13,
    textAlign: 'center',
  },
  retry: {
    flexDirection: 'row',
    gap: 10,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  notice: {
    ...getFontConfig(fontFamilies.body, '600'),
    fontSize: 14,
    flexShrink: 1,
  },
  lines: { gap: 14, paddingVertical: 16, alignItems: 'flex-end' },
  line: { height: 12, width: '100%', borderRadius: 6 },
  short: { width: '68%' },
});

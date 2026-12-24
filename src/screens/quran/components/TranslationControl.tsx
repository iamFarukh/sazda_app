import { useRef, useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TrueSheet } from '@lodev09/react-native-true-sheet';
import { Languages, ChevronDown, Check, X } from 'lucide-react-native';
import { MotionPressable } from '../../../components/atoms/MotionPressable';
import { useTrueSheetOpenSync } from '../../../hooks/useTrueSheetOpenSync';
import { useQuranProgressStore } from '../../../store/quranProgressStore';
import type { QuranTranslation } from '../../../services/quranApi';
import type { SurahReaderColors as Colors } from '../../../services/quran/surahReaderAppearance';
import { fontFamilies, getFontConfig } from '../../../theme/typography';
import { hapticLight } from '../../../utils/appHaptics';

export const editionNames = {
  en: 'English',
  hi: 'Hindi',
  ur: 'Urdu',
  'ur-Deva': 'Urdu in Devanagari',
};
const notes = {
  en: 'Saheeh International',
  hi: 'Suhel Farooq Khan and Saifur Rahman Nadwi',
  ur: 'Kanzul Iman · Imam Ahmad Raza Khan · Offline',
  'ur-Deva':
    'Kanzul Iman · Offline draft. Automatic transliteration may contain errors.',
};
type Props = {
  colors: Colors;
  visible?: boolean;
  setVisible?: (value: boolean) => void;
};
export function TranslationOptionsSheet({
  colors: c,
  visible = true,
  setVisible,
  close,
}: Props & { close: () => void }) {
  const language = useQuranProgressStore(st => st.translationLanguage);
  const sheet = useRef<TrueSheet>(null);
  const didDismiss = useTrueSheetOpenSync(sheet, true, close);
  const { height, fontScale } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const choices: (QuranTranslation | null)[] = ['ur', 'ur-Deva', 'en', 'hi'];
  if (setVisible) choices.unshift(null);
  return (
    <TrueSheet
      ref={sheet}
      backgroundColor={c.paper}
      grabber={false}
      cornerRadius={28}
      detents={[
        Math.min(
          0.92,
          (155 + choices.length * 94 * Math.max(fontScale, 1) + bottom) /
            height,
        ),
      ]}
      scrollable
      insetAdjustment="never"
      onDidDismiss={didDismiss}
    >
      <View style={s.header}>
        <Text accessibilityRole="header" style={[s.heading, { color: c.ink }]}>
          Translation
        </Text>
        <MotionPressable
          accessibilityLabel="Close"
          style={[s.close, { backgroundColor: c.soft }]}
          onPress={() => sheet.current?.dismiss()}
        >
          <X color={c.ink} size={20} />
        </MotionPressable>
      </View>
      <ScrollView
        nestedScrollEnabled
        contentContainerStyle={[s.list, { paddingBottom: bottom + 16 }]}
      >
        {choices.map(value => {
          const checked = (visible ? language : null) === value;
          return (
            <MotionPressable
              key={value ?? 'none'}
              accessibilityRole="radio"
              accessibilityState={{ checked }}
              style={[s.row, checked && { backgroundColor: c.soft }]}
              onPress={() => {
                if (value)
                  useQuranProgressStore
                    .getState()
                    .setTranslationLanguage(value);
                setVisible?.(!!value);
                hapticLight();
                sheet.current?.dismiss();
              }}
            >
              <View style={s.copy}>
                <Text style={[s.name, { color: checked ? c.accent : c.ink }]}>
                  {value ? editionNames[value] : 'Arabic only'}
                </Text>
                <Text
                  style={[
                    s.note,
                    { color: value === 'ur-Deva' ? c.gold : c.muted },
                  ]}
                >
                  {value ? notes[value] : 'Read without a translation'}
                </Text>
              </View>
              {checked ? <Check size={21} color={c.accent} /> : null}
            </MotionPressable>
          );
        })}
      </ScrollView>
    </TrueSheet>
  );
}
export function TranslationSwitch(props: Props) {
  const [open, setOpen] = useState(false);
  const { colors: c, visible = true } = props;
  const language = useQuranProgressStore(st => st.translationLanguage);
  const name = visible
    ? language === 'ur-Deva'
      ? 'Devanagari · Draft'
      : editionNames[language]
    : 'Arabic only';
  return (
    <>
      <MotionPressable
        style={[s.button, { backgroundColor: c.soft }]}
        onPress={() => setOpen(true)}
        accessibilityLabel={`Translation, ${name}. Change language`}
      >
        {props.setVisible && <Languages size={18} color={c.accent} />}
        <Text style={[s.buttonLabel, { color: c.accent }]}>{name}</Text>
        <ChevronDown size={16} color={c.accent} />
      </MotionPressable>
      {open && (
        <TranslationOptionsSheet {...props} close={() => setOpen(false)} />
      )}
    </>
  );
}
export function TranslationText({
  value,
  language,
  colors: c,
  scale,
}: {
  value: string;
  language: QuranTranslation;
  colors: Colors;
  scale: number;
}) {
  const ur = language === 'ur';
  const size = (ur ? 22 : language === 'en' ? 17 : 19) * scale;
  return (
    <Text
      selectable
      accessibilityLanguage={ur ? 'ur' : language === 'en' ? 'en' : 'hi-IN'}
      style={[
        ur ? s.urdu : language === 'en' ? s.english : s.deva,
        {
          fontSize: size,
          lineHeight: Math.ceil(size * (ur ? 1.95 : 1.65)),
          color: c.body,
        },
      ]}
    >
      {value}
    </Text>
  );
}
const s = StyleSheet.create({
  list: { paddingHorizontal: 18 },
  button: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    borderRadius: 24,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  buttonLabel: {
    ...getFontConfig(fontFamilies.body, '700'),
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    flexShrink: 1,
  },
  header: {
    paddingHorizontal: 22,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  heading: {
    ...getFontConfig(fontFamilies.arabic, '700'),
    fontSize: 27,
    flex: 1,
  },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    minHeight: 78,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  copy: { flex: 1, gap: 4 },
  name: {
    ...getFontConfig(fontFamilies.body, '700'),
    fontSize: 16,
    lineHeight: 23,
  },
  note: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'left',
    writingDirection: 'ltr',
  },
  english: { ...getFontConfig(fontFamilies.body, '500') },
  deva: { writingDirection: 'ltr', textAlign: 'left' },
  urdu: { writingDirection: 'rtl', textAlign: 'right' },
});

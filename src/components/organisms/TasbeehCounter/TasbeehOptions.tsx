import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from 'react-native-reanimated';
import { X } from 'lucide-react-native';
import { MotionPressable } from '../../atoms/MotionPressable';
import { fontFamilies, getFontConfig } from '../../../theme/typography';
import { useHomeTheme } from '../../../screens/home/homeTheme';
import {
  useTasbeehStore,
  type TasbeehGoalMode,
} from '../../../store/tasbeehStore';

type Choice = TasbeehGoalMode | 'reset' | 'clear';
type Props = { choice: Choice; close: () => void; onReset: () => void };

export function TasbeehOptions({ choice, close, onReset }: Props) {
  const c = useHomeTheme();
  const { bottom, top } = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [draft, setDraft] = useState(() =>
    String(useTasbeehStore.getState().customTarget),
  );
  const [clear, setClear] = useState(false);
  const all = choice === 'clear' || clear;
  const reset = choice === 'reset' && !all;
  const custom = choice === 'custom';
  const n = Number(draft);
  const valid = !custom || (/^[0-9]{1,4}$/.test(draft) && n >= 1);
  const { currentCount, cycles, phaseIndex, goalMode, customTarget } =
    useTasbeehStore.getState();
  const hasProgress = currentCount > 0 || phaseIndex > 0;
  const same = custom && goalMode === 'custom' && customTarget === n;
  const title = all
    ? 'Reset everything?'
    : reset
    ? 'Reset count?'
    : custom
    ? 'Custom goal'
    : choice === 'single100'
    ? 'Switch to 100?'
    : 'Switch to 33, 33, 34?';
  const detail = all
    ? 'This clears the current count and all completed cycles.'
    : reset
    ? 'Start this count again from zero. Completed cycles are kept.'
    : hasProgress && !same
    ? 'This starts a new count. Completed cycles are kept.'
    : 'Choose how many taps complete a cycle.';
  const action = all
    ? 'Reset all'
    : reset
    ? 'Reset count'
    : custom
    ? 'Save goal'
    : 'Switch goal';
  const submit = () => {
    if (!valid) return;
    const store = useTasbeehStore.getState();
    if (all) store.resetAll();
    else if (reset) store.resetPhase();
    else if (custom && !same) store.applyCustomGoal(n);
    else if (choice === 'single100' || choice === 'traditional33')
      store.setGoalMode(choice);
    if (!same) onReset();
    close();
  };
  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      onRequestClose={close}
      animationType={reduced ? 'none' : 'fade'}
    >
      <KeyboardAvoidingView
        style={[s.cover, { paddingTop: top }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={close}
          accessible={false}
        />
        <View
          style={[
            s.sheet,
            {
              backgroundColor: c.paper,
              paddingBottom: Math.max(18, bottom + 8),
            },
          ]}
        >
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>
            <View style={s.header}>
              <Text
                accessibilityRole="header"
                style={[s.title, { color: c.ink }]}
              >
                {title}
              </Text>
              <MotionPressable
                style={s.close}
                accessibilityLabel="Close"
                onPress={close}
              >
                <X color={c.ink} size={21} />
              </MotionPressable>
            </View>
            <Text style={[s.detail, { color: c.muted }]}>{detail}</Text>
            {custom && (
              <>
                <TextInput
                  value={draft}
                  onChangeText={setDraft}
                  keyboardType="number-pad"
                  returnKeyType="done"
                  autoFocus
                  selectTextOnFocus
                  onSubmitEditing={submit}
                  style={[
                    s.input,
                    {
                      borderColor: valid ? c.accent : c.gold,
                      color: c.ink,
                      backgroundColor: c.surface,
                    },
                  ]}
                  selectionColor={c.accent}
                  placeholder="99"
                  placeholderTextColor={c.muted}
                  accessibilityLabel="Taps per cycle, 1 to 9999"
                />
                <Text
                  accessibilityLiveRegion="polite"
                  style={[s.detail, { color: valid ? c.muted : c.gold }]}
                >
                  Enter a whole number from 1 to 9,999.
                </Text>
              </>
            )}
            <View style={s.actions}>
              <MotionPressable
                accessibilityLabel="Cancel"
                style={[s.button, { backgroundColor: c.soft }]}
                onPress={close}
              >
                <Text style={[s.label, { color: c.accent }]}>Cancel</Text>
              </MotionPressable>
              <MotionPressable
                accessibilityLabel={action}
                disabled={!valid}
                accessibilityState={{ disabled: !valid }}
                style={[
                  s.button,
                  { backgroundColor: valid ? c.accent : c.line },
                ]}
                onPress={submit}
              >
                <Text style={[s.label, { color: valid ? c.paper : c.muted }]}>
                  {action}
                </Text>
              </MotionPressable>
            </View>
            {reset && (cycles > 0 || phaseIndex > 0) && (
              <MotionPressable
                accessibilityLabel="Reset all cycles"
                style={s.restart}
                onPress={() => setClear(true)}
              >
                <Text style={[s.label, { color: c.muted }]}>
                  Reset all cycles
                </Text>
              </MotionPressable>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
const s = StyleSheet.create({
  cover: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,15,21,.62)',
  },
  sheet: {
    width: '100%',
    maxWidth: 540,
    maxHeight: '100%',
    alignSelf: 'center',
    paddingTop: 14,
    paddingHorizontal: 22,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  title: {
    ...getFontConfig(fontFamilies.headline, '800'),
    fontSize: 23,
    flex: 1,
  },
  close: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detail: {
    ...getFontConfig(fontFamilies.body, '500'),
    fontSize: 14,
    lineHeight: 21,
  },
  input: {
    ...getFontConfig(fontFamilies.headline, '800'),
    fontSize: 28,
    marginTop: 20,
    marginBottom: 7,
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 12,
    textAlign: 'center',
  },
  actions: { flexDirection: 'row', gap: 12, marginTop: 22 },
  button: {
    flex: 1,
    minHeight: 50,
    borderRadius: 26,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    ...getFontConfig(fontFamilies.body, '700'),
    fontSize: 15,
    textAlign: 'center',
  },
  restart: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
});

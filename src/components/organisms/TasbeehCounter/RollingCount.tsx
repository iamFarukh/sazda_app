import { memo, useLayoutEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { sanctuary as sky } from '../../../screens/home/homeTheme';
import { fontFamilies, getFontConfig } from '../../../theme/typography';
import { motion } from '../../../theme/motion';

const Wheel = memo(function DigitWheel({
  from,
  to,
  roll,
  fontSize,
}: {
  from: string;
  to: string;
  roll: SharedValue<number>;
  fontSize: number;
}) {
  const height = Math.ceil(fontSize * 1.11);
  const slide = useAnimatedStyle(() => ({
    transform: [{ translateY: (from === to ? -1 : -roll.value) * height }],
  }));
  const type = { fontSize, lineHeight: height, height, width: fontSize };
  return (
    <View style={{ width: fontSize * 0.68, height }}>
      <Animated.View style={[s.column, slide]}>
        <Text allowFontScaling={false} style={[s.digit, type]}>
          {from}
        </Text>
        <Text allowFontScaling={false} style={[s.digit, type]}>
          {to}
        </Text>
      </Animated.View>
    </View>
  );
});

// Keep the ones column mounted across carries and only roll digits that
// changed. Two glyphs per column bound the cost even during long sessions.
export const RollingCount = memo(function CountWheels({
  count,
  size,
  reduced,
}: {
  count: number;
  size: number;
  reduced: boolean;
}) {
  const value = String(count);
  const [pair, setPair] = useState({ from: value, to: value });
  if (pair.to !== value) setPair({ from: pair.to, to: value });
  const roll = useSharedValue(1);
  useLayoutEffect(() => {
    if (reduced || pair.from === pair.to) return;
    roll.value = 0;
    roll.value = withTiming(1, {
      duration: 188,
      easing: Easing.bezier(...motion.entrance),
    });
  }, [pair, reduced, roll]);
  const fontSize = size * (count > 999 ? 0.165 : count > 99 ? 0.199 : 0.232);
  const height = Math.ceil(fontSize * 1.11);
  return (
    <View
      style={[s.row, { height }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {reduced ? (
        <Text
          style={[s.digit, { fontSize, lineHeight: height }]}
          allowFontScaling={false}
        >
          {value}
        </Text>
      ) : (
        value.split('').map((to, i) => {
          const place = value.length - 1 - i;
          return (
            <Wheel
              key={place}
              from={pair.from[pair.from.length - 1 - place] ?? ''}
              to={to}
              roll={roll}
              fontSize={fontSize}
            />
          );
        })
      )}
    </View>
  );
});

const s = StyleSheet.create({
  row: { flexDirection: 'row', direction: 'ltr', overflow: 'hidden' },
  column: { alignItems: 'center' },
  digit: {
    ...getFontConfig(fontFamilies.headline, '800'),
    color: sky.ink,
    textAlign: 'center',
    includeFontPadding: false,
    fontVariant: ['tabular-nums'],
  },
});

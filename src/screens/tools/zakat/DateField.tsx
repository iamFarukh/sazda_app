import { useState } from 'react';
import { Keyboard, Pressable, View } from 'react-native';
import { CalendarDays } from 'lucide-react-native';
import { MonthCalendarModal } from '../../../components/molecules/MonthCalendarModal/MonthCalendarModal';
import { prettyDate, validDay, localDate } from '../../../features/zakat';
import { Label, z, useHomeTheme } from './ZakatUI';

export function DateField({
  label,
  value,
  change,
  pastOnly,
  optional,
}: {
  label: string;
  value: string;
  change: (value: string) => void;
  pastOnly?: boolean;
  optional?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const c = useHomeTheme();
  const text = value ? prettyDate(value) : 'Choose a date';
  return (
    <View style={z.tight}>
      <View style={z.line}>
        <Label>{label}</Label>
        {optional && !!value && (
          <Pressable
            accessibilityRole="button"
            hitSlop={9}
            accessibilityLabel={'Clear ' + label}
            onPress={() => change('')}
          >
            <Label accent>Clear</Label>
          </Pressable>
        )}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label + ', ' + text}
        style={({ pressed }) => [
          z.field,
          { backgroundColor: c.surface, borderColor: c.line },
          pressed && z.pressed,
        ]}
        onPress={() => {
          Keyboard.dismiss();
          setOpen(true);
        }}
      >
        <CalendarDays size={19} color={c.accent} />
        <Label>{text}</Label>
      </Pressable>
      {open && (
        <MonthCalendarModal
          visible
          dateTitle={label}
          selectedKey={validDay(value) ? value : localDate()}
          maxKey={pastOnly ? localDate() : '9999-12-31'}
          minKey="1000-01-01"
          onSelectDate={change}
          onClose={() => setOpen(false)}
        />
      )}
    </View>
  );
}

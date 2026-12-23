import { StatusBar, type StatusBarProps } from 'react-native';
import { useIsFocused } from '@react-navigation/native';

// Owns the focus subscription so a tab switch re-renders only this leaf,
// not the whole screen that wants the status bar style.
export function FocusedStatusBar(props: StatusBarProps) {
  return useIsFocused() ? <StatusBar {...props} /> : null;
}

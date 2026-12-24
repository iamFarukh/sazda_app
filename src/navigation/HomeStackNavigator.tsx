import { StyleSheet, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { HomeScreen } from '../screens/home/HomeScreen';
import { HijriCalendarScreen } from '../screens/tools/HijriCalendarScreen';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { useThemedStackScreenOptions } from './useThemedStackScreenOptions';
import type { HomeStackParamList } from './types';

const Stack = createNativeStackNavigator<HomeStackParamList>();
const styles = StyleSheet.create({ calendar: { flex: 1 } });

// Home draws underneath the floating dock. Tools already reserves its space.
function HomeCalendar() {
  const dock = useBottomTabBarHeight();
  return (
    <View style={[styles.calendar, { paddingBottom: dock }]}>
      <HijriCalendarScreen />
    </View>
  );
}

export function HomeStackNavigator() {
  const screenOptions = useThemedStackScreenOptions();
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen name="HomeMain" component={HomeScreen} />
      <Stack.Screen name="HijriCalendar" component={HomeCalendar} />
    </Stack.Navigator>
  );
}

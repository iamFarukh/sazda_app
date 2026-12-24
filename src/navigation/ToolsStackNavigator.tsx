import { useEffect, useMemo } from 'react';
import { Platform } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { createNativeStackNavigator, type NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { TasbeehScreen } from '../screens/tools/TasbeehScreen';
import { ToolsHomeScreen } from '../screens/tools/ToolsHomeScreen';
import { PrayerTrackerScreen } from '../screens/tools/PrayerTrackerScreen';
import { ZakatCalculatorScreen } from '../screens/tools/ZakatCalculatorScreen';
import { ZakatDashboardScreen } from '../screens/tools/zakat/ZakatDashboardScreen';
import { ZakatAddPaymentScreen } from '../screens/tools/zakat/ZakatAddPaymentScreen';
import { ZakatPaymentHistoryScreen } from '../screens/tools/zakat/ZakatPaymentHistoryScreen';
import { ZakatInsightsScreen } from '../screens/tools/zakat/ZakatInsightsScreen';
import { ZakatCycleEditScreen, ZakatCycleManageScreen } from '../screens/tools/zakat/ZakatCycleManageScreen';
import { DailyDuasScreen } from '../screens/tools/DailyDuasScreen';
import { HijriCalendarScreen } from '../screens/tools/HijriCalendarScreen';
import { useAuthStore } from '../store/authStore';
import { setZakatSyncUser } from '../services/firebase/zakatCloudSync';
import { setPrayerSyncUser } from '../services/firebase/prayerTrackerCloudSync';
import { setTasbeehSyncUser } from '../services/firebase/tasbeehCloudSync';
import { useThemedStackScreenOptions } from './useThemedStackScreenOptions';
import type { ToolsStackParamList } from './types';

const Stack = createNativeStackNavigator<ToolsStackParamList>();

export function ToolsStackNavigator() {
  const screenOptions = useThemedStackScreenOptions();
  const reduced = useReducedMotion();
  const toolOptions = useMemo<NativeStackNavigationOptions>(() => ({
    animation: reduced ? 'none' : Platform.OS === 'android' ? 'fade_from_bottom' : 'default',
  }), [reduced]);
  const uid = useAuthStore(s => s.firebaseUser?.uid ?? null);

  useEffect(() => {
    setZakatSyncUser(uid);
    setPrayerSyncUser(uid);
    setTasbeehSyncUser(uid);
  }, [uid]);

  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen
        name="ToolsMain"
        component={ToolsHomeScreen}
        options={{ title: 'Tools', headerBackTitle: 'Tools', headerShown: false }}
      />
      <Stack.Screen name="Tasbeeh" component={TasbeehScreen} />
      <Stack.Group screenOptions={toolOptions}>
        <Stack.Screen name="ZakatHome" component={ZakatDashboardScreen} />
        <Stack.Screen name="ZakatCalculator" component={ZakatCalculatorScreen} />
        <Stack.Screen name="ZakatAddPayment" component={ZakatAddPaymentScreen} />
        <Stack.Screen name="ZakatPaymentHistory" component={ZakatPaymentHistoryScreen} />
        <Stack.Screen name="ZakatInsights" component={ZakatInsightsScreen} />
        <Stack.Screen name="ZakatCycleManage" component={ZakatCycleManageScreen} />
        <Stack.Screen name="ZakatCycleEdit" component={ZakatCycleEditScreen} />
        <Stack.Screen name="PrayerTracker" component={PrayerTrackerScreen} />
      </Stack.Group>
      <Stack.Screen name="DailyDuas" component={DailyDuasScreen} />
      <Stack.Screen name="HijriCalendar" component={HijriCalendarScreen} />
    </Stack.Navigator>
  );
}

/**
 * @format
 */
import 'react-native-gesture-handler';
import { AppRegistry, Platform } from 'react-native';
import notifee, { EventType } from '@notifee/react-native';
import { refreshReminders } from './src/services/notifications/reminderSync';
import App from './App';
import { name as appName } from './app.json';

AppRegistry.registerComponent(appName, () => App);

// Top up the rolling window once a day while Android delivers dated alerts.
if (Platform.OS === 'android') {
  notifee.onBackgroundEvent(async ({ type, detail }) => {
    if (type === EventType.DELIVERED && detail.notification?.id?.startsWith('sazda-adhan-')) {
      await refreshReminders(undefined, true);
    }
  });
}

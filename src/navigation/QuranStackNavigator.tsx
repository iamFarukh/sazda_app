import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useReducedMotion } from 'react-native-reanimated';
import { QuranHomeScreen } from '../screens/quran/QuranHomeScreen';
import { SurahListScreen } from '../screens/quran/SurahListScreen';
import { MushafReaderScreen } from '../screens/quran/MushafReaderScreen';
import { SurahReaderScreen } from '../screens/quran/SurahReaderScreen';
import { TafsirScreen } from '../screens/quran/TafsirScreen';
import { QuranAudioPlayerScreen } from '../screens/quran/QuranAudioPlayerScreen';
import { useThemedStackScreenOptions } from './useThemedStackScreenOptions';
import type { QuranStackParamList } from './types';

const Stack = createNativeStackNavigator<QuranStackParamList>();

export function QuranStackNavigator() {
  const reduced = useReducedMotion();
  const screenOptions = useThemedStackScreenOptions();
  return (
    <Stack.Navigator screenOptions={screenOptions}>
      <Stack.Screen name="QuranHome" component={QuranHomeScreen} />
      <Stack.Screen name="SurahList" component={SurahListScreen} />
      <Stack.Screen
        name="SurahReader"
        component={SurahReaderScreen}
        options={{ animation: reduced ? 'none' : 'slide_from_right' }}
      />
      <Stack.Screen
        name="QuranAudioPlayer"
        component={QuranAudioPlayerScreen}
        options={{ headerShown: false, animation: 'slide_from_bottom' }}
      />
      <Stack.Screen
        name="MushafReader"
        component={MushafReaderScreen}
        options={{
          headerShown: false,
          headerBackVisible: false,
          animation: reduced ? 'none' : 'slide_from_right',
        }}
      />
      <Stack.Screen
        name="Tafsir"
        component={TafsirScreen}
        options={{ animation: reduced ? 'none' : 'slide_from_right' }}
      />
    </Stack.Navigator>
  );
}

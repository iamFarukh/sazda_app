import { QueryClientProvider } from '@tanstack/react-query';
import { useMemo, type PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthBootstrap } from '../components/organisms/AuthBootstrap';
import { createAppQueryClient } from '../services/queryClient';
import { SkyNightSync } from '../theme/skyNight';
import {
  ThemePaletteContext,
  useResolvedPalette,
} from '../theme/useThemePalette';

function ThemedRoot({ children }: PropsWithChildren) {
  const palette = useResolvedPalette();
  return (
    <ThemePaletteContext.Provider value={palette}>
      <View style={[styles.flex, { backgroundColor: palette.colors.surface }]}>
        {children}
      </View>
    </ThemePaletteContext.Provider>
  );
}

export function AppProviders({ children }: PropsWithChildren) {
  const queryClient = useMemo(() => createAppQueryClient(), []);

  return (
    <GestureHandlerRootView style={styles.flex}>
      <SafeAreaProvider>
        <AuthBootstrap>
          <QueryClientProvider client={queryClient}>
            <SkyNightSync />
            <ThemedRoot>{children}</ThemedRoot>
          </QueryClientProvider>
        </AuthBootstrap>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
});

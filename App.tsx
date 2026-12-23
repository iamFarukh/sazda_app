/**
 * @format
 */
import { StatusBar, View, StyleSheet } from 'react-native';
import { useAppStore } from './src/store/appStore';
import { AppProviders } from './src/app/AppProviders';
import { RootNavigator } from './src/navigation/RootNavigator';
import { useThemePalette } from './src/theme/useThemePalette';
import { AnimatedSplashScreen } from './src/components/organisms/AnimatedSplashScreen';
import { AppAlertManager } from './src/components/organisms/AppAlert/AppAlertManager';
import { ErrorBoundary } from './src/components/atoms/ErrorBoundary';

function ThemedStatusBar() {
  const { scheme } = useThemePalette();
  return <StatusBar barStyle={scheme === 'dark' ? 'light-content' : 'dark-content'} />;
}

function AppContent() {
  const showSplash = useAppStore(s => s.showSplash);
  const hideSplash = useAppStore(s => s.hideSplash);

  return (
    <View style={StyleSheet.absoluteFill}>
      <ThemedStatusBar />
      <RootNavigator />
      <AppAlertManager />
      {showSplash && (
        <View style={[StyleSheet.absoluteFill, { zIndex: 9999, elevation: 9999 }]}>
          <AnimatedSplashScreen onAnimationEnd={hideSplash} />
        </View>
      )}
    </View>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <AppProviders>
        <AppContent />
      </AppProviders>
    </ErrorBoundary>
  );
}

export default App;

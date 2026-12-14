import { AppErrorBoundary, AppIcon, ThemeProvider, useGeist } from '@ismou-workspace/mobile-ui';
import { detectLocale } from '@ismou-workspace/translations';
import { LocaleProvider } from '@ismou-workspace/translations/react';
import { Slot } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { setBackgroundColorAsync } from 'expo-system-ui';
import { type ReactNode, useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useMessages } from '../src/translations';

void SplashScreen.preventAutoHideAsync();

/** The phone's language: there is no account to ask yet. */
const deviceLocale = detectLocale([Intl.DateTimeFormat().resolvedOptions().locale]);

/** Under the language, so the safety net speaks it. */
function Safe({ children }: { children: ReactNode }) {
  const t = useMessages();
  return (
    <AppErrorBoundary
      mark={<AppIcon brand="core" size={96} label={t.ismou.name} />}
      title={t.error.title}
      description={t.error.description}
      retryLabel={t.error.retry}
    >
      {children}
    </AppErrorBoundary>
  );
}

export default function RootLayout() {
  const fontsReady = useGeist();

  useEffect(() => {
    // The strip behind the status bar takes the window's colour: the app's background.
    void setBackgroundColorAsync('#ffffff');
  }, []);

  useEffect(() => {
    if (fontsReady) void SplashScreen.hideAsync();
  }, [fontsReady]);

  if (!fontsReady) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider primary="blue">
          <StatusBar style="dark" />
          <LocaleProvider locale={deviceLocale}>
            <Safe>
              <Slot />
            </Safe>
          </LocaleProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

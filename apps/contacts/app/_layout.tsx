import { NativeAccountProvider } from '@ismou-workspace/mobile-platform';
import {
  AppErrorBoundary,
  AppIcon,
  AppTint,
  ConfirmHost,
  colors,
  ToastProvider,
  useHostGrotesk,
} from '@ismou-workspace/mobile-ui';
import { detectLocale } from '@ismou-workspace/translations';
import { LocaleProvider } from '@ismou-workspace/translations/react';
import { Slot } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { setBackgroundColorAsync } from 'expo-system-ui';
import { type ReactNode, useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { renderGate } from '../src/gate';
import { useMessages } from '../src/translations';

void SplashScreen.preventAutoHideAsync();

/** The phone's language: the account's is not needed to show the screens. */
const deviceLocale = detectLocale([Intl.DateTimeFormat().resolvedOptions().locale]);

/** Under the language, so the safety net speaks it. */
function Safe({ children }: { children: ReactNode }) {
  const t = useMessages();
  return (
    <AppErrorBoundary
      mark={<AppIcon app="contacts" label="Contacts" />}
      title={t.error.title}
      description={t.error.description}
      retryLabel={t.error.retry}
    >
      {children}
    </AppErrorBoundary>
  );
}

export default function RootLayout() {
  const fontsReady = useHostGrotesk();

  useEffect(() => {
    // The strip behind the status bar takes the window's colour: the app's background.
    void setBackgroundColorAsync(colors.white);
  }, []);

  useEffect(() => {
    if (fontsReady) void SplashScreen.hideAsync();
  }, [fontsReady]);

  if (!fontsReady) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.white }}>
      <KeyboardProvider>
        <SafeAreaProvider>
          <AppTint name="mint">
            <StatusBar style="dark" />
            <LocaleProvider locale={deviceLocale}>
              <ToastProvider>
                <Safe>
                  <NativeAccountProvider scope="contacts" renderGate={renderGate}>
                    <Slot />
                  </NativeAccountProvider>
                </Safe>
                <ConfirmHost />
              </ToastProvider>
            </LocaleProvider>
          </AppTint>
        </SafeAreaProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

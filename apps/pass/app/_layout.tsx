import { NativePlatformProvider } from '@ismou-workspace/mobile-platform';
import {
  AppErrorBoundary,
  AppIcon,
  renderTopBar,
  ThemeProvider,
  topBarOptions,
  useColors,
  useGeist,
} from '@ismou-workspace/mobile-ui';
import { detectLocale } from '@ismou-workspace/translations';
import { LocaleProvider } from '@ismou-workspace/translations/react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { setBackgroundColorAsync } from 'expo-system-ui';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PASS_BRAND, PASS_PRIMARY } from '../src/brand';
import { renderGate } from '../src/gate';
import { useMessages } from '../src/translations';
import { VaultGate } from '../src/vault/vault-gate';

void SplashScreen.preventAutoHideAsync();

/** The phone's language: the account's is not needed to show the screens. */
const deviceLocale = detectLocale([Intl.DateTimeFormat().resolvedOptions().locale]);

/** Pass's screens, once its session is open and the vault is unlocked. */
function Screens() {
  const colors = useColors();
  const t = useMessages();
  return (
    <AppErrorBoundary
      mark={<AppIcon brand={PASS_BRAND} size={96} label={t.app.name} />}
      title={t.error.title}
      description={t.error.description}
      retryLabel={t.error.retry}
    >
      <VaultGate>
        <Stack
          screenOptions={{
            ...topBarOptions(colors),
            header: renderTopBar,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="item/[id]" />
          <Stack.Screen name="item/form" />
          <Stack.Screen name="picker" />
        </Stack>
      </VaultGate>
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
      <KeyboardProvider>
        <SafeAreaProvider>
          <ThemeProvider primary={PASS_PRIMARY}>
            <StatusBar style="dark" />
            <LocaleProvider locale={deviceLocale}>
              <NativePlatformProvider app="pass" renderGate={renderGate}>
                <Screens />
              </NativePlatformProvider>
            </LocaleProvider>
          </ThemeProvider>
        </SafeAreaProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

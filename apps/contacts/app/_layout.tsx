import { NativeAccountProvider } from '@ismou-workspace/mobile-platform';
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
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { renderGate } from '../src/gate';
import { useMessages } from '../src/translations';

void SplashScreen.preventAutoHideAsync();

/** The phone's language: the account's is not needed to show the screens. */
const deviceLocale = detectLocale([Intl.DateTimeFormat().resolvedOptions().locale]);

/** The app's screens, in the language spoken. */
function Screens() {
  const colors = useColors();
  const t = useMessages();
  return (
    <AppErrorBoundary
      mark={<AppIcon brand="contacts" size={96} label="Contacts" />}
      title={t.error.title}
      description={t.error.description}
      retryLabel={t.error.retry}
    >
      <Stack
        screenOptions={{
          ...topBarOptions(colors),
          header: renderTopBar,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" options={{ title: t.contacts.title }} />
      </Stack>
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
        <ThemeProvider primary="orange">
          <StatusBar style="dark" />
          <LocaleProvider locale={deviceLocale}>
            <NativeAccountProvider scope="contacts" renderGate={renderGate}>
              <Screens />
            </NativeAccountProvider>
          </LocaleProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

import { NativePlatformProvider } from '@ismou-workspace/mobile-platform';
import {
  AppErrorBoundary,
  AppIcon,
  ImageViewerHost,
  renderTopBar,
  ThemeProvider,
  topBarOptions,
  useColors,
  useGeist,
} from '@ismou-workspace/mobile-ui';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { setBackgroundColorAsync } from 'expo-system-ui';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { renderGate } from '@/gate';
import { useMessages } from '@/translations';

void SplashScreen.preventAutoHideAsync();

/** Artemis's screens, once its session is open. */
function Screens() {
  const colors = useColors();
  const t = useMessages();
  return (
    <AppErrorBoundary
      mark={<AppIcon brand="artemis" size={96} label="Artemis" />}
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
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="search" options={{ title: t.search.title }} />
        <Stack.Screen name="rename" options={{ title: t.conversations.rename.title }} />
        <Stack.Screen name="agents/form" options={{ title: t.agents.form.createTitle }} />
        {/* The settings are a native stack of their own: their headers and back come from it. */}
        <Stack.Screen name="settings" options={{ headerShown: false }} />
      </Stack>
      {/* Pictures full screen: above every screen, never inside a message's gestures. */}
      <ImageViewerHost />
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
          <ThemeProvider primary="pink">
            <StatusBar style="dark" />
            <NativePlatformProvider app="artemis" renderGate={renderGate}>
              <Screens />
            </NativePlatformProvider>
          </ThemeProvider>
        </SafeAreaProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

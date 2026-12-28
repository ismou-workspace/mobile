import { NativePlatformProvider } from '@ismou-workspace/mobile-platform';
import {
  AppErrorBoundary,
  AppIcon,
  AppTint,
  ConfirmHost,
  ImageViewerHost,
  ToastProvider,
  useHostGrotesk,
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

/** Artemis's screen, once its session is open. */
function Screens() {
  const t = useMessages();
  return (
    <AppErrorBoundary
      mark={<AppIcon app="artemis" size={96} label="Artemis" />}
      title={t.error.title}
      description={t.error.description}
      retryLabel={t.error.retry}
    >
      <ToastProvider>
        <Stack
          screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#ffffff' } }}
        />
        <ConfirmHost />
        {/* Pictures full screen: above every screen, never inside a message's gestures. */}
        <ImageViewerHost />
      </ToastProvider>
    </AppErrorBoundary>
  );
}

export default function RootLayout() {
  const fontsReady = useHostGrotesk();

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
          <AppTint name="pink">
            <StatusBar style="dark" />
            <NativePlatformProvider app="artemis" renderGate={renderGate}>
              <Screens />
            </NativePlatformProvider>
          </AppTint>
        </SafeAreaProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

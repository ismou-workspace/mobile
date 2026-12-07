import { useIsmouAccount } from '@ismou-workspace/mobile-account';
import { StatusBar } from 'expo-status-bar';
import { setBackgroundColorAsync } from 'expo-system-ui';
import { type ReactNode, useEffect, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Spinner } from '../components/feedback';
import { Canvas } from '../layout/canvas';
import { PortalHost } from '../overlays/portal';
import { ToastViewport } from '../overlays/toast';
import { SignInScreen } from '../screens/sign-in';
import { APP_MARKS, type AppMarkName, PALETTE } from '../theme/design-tokens';
import { useDesignFonts } from '../theme/fonts';
import { ThemeProvider } from '../theme/theme';
import { AccountContext, AppContext } from './context';

/**
 * The root of an Ismou app: its colour (its mark's primary), Geist, the gestures, the keyboard,
 * the safe areas, and the layer of sheets, dialogs and toasts over its screens.
 */
export function IsmouApp({
  app,
  name,
  children,
}: {
  app: AppMarkName;
  /** Its name, as the sidebar and the sign-in show it. */
  name: string;
  children: ReactNode;
}) {
  const fontsReady = useDesignFonts();
  const primary = APP_MARKS[app].primary;
  const info = useMemo(() => ({ app, name }), [app, name]);

  // The window behind the screens: the canvas, so a screen's edge never shows white.
  useEffect(() => {
    void setBackgroundColorAsync(PALETTE[primary].canvas);
  }, [primary]);

  return (
    <GestureHandlerRootView style={styles.fill}>
      <KeyboardProvider>
        <SafeAreaProvider>
          <ThemeProvider primary={primary}>
            <AppContext.Provider value={info}>
              <StatusBar style="dark" />
              <PortalHost>
                {fontsReady ? children : <Canvas />}
                <ToastViewport />
              </PortalHost>
            </AppContext.Provider>
          </ThemeProvider>
        </SafeAreaProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Its children once the device is signed in to Ismou (`useAccount` gives the account); the sign-in
 * before. Signing out anywhere comes back here.
 */
export function AccountGate({ children }: { children: ReactNode }) {
  const account = useIsmouAccount();
  if (account === undefined) {
    return (
      <Canvas>
        <Spinner fill />
      </Canvas>
    );
  }
  if (account === null) return <SignInScreen />;
  return <AccountContext.Provider value={account}>{children}</AccountContext.Provider>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});

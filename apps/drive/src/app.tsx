import { useIsmouAccount } from '@ismou-workspace/mobile-account';
import { refreshStorageRoots } from '@ismou-workspace/mobile-drive-provider';
import { SignInForm, space, usePalette } from '@ismou-workspace/mobile-ui';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StatusBar as AndroidStatusBar,
  BackHandler,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { AccountScreen } from './features/account-screen';
import { FolderScreen } from './features/folder-screen';

/** Where the person is: the top of the drive, a folder below it, or the account. */
type Place = { kind: 'folder'; id: string | null; name?: string } | { kind: 'account' };

const TOP: Place = { kind: 'folder', id: null };

/** Signed out, the drive is its sign-in; signed in, a stack of places, Back going up it. */
export default function App() {
  const palette = usePalette();
  const account = useIsmouAccount();
  const [places, setPlaces] = useState<Place[]>([TOP]);

  // Android's storage shows the drive only while an account is signed in.
  useEffect(() => {
    if (account !== undefined) void refreshStorageRoots().catch(() => undefined);
    if (!account) setPlaces([TOP]);
  }, [account]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (places.length === 1) return false;
      setPlaces(places.slice(0, -1));
      return true;
    });
    return () => subscription.remove();
  }, [places]);

  const push = (place: Place) => setPlaces([...places, place]);
  const back = places.length > 1 ? () => setPlaces(places.slice(0, -1)) : undefined;
  const place = places[places.length - 1] ?? TOP;

  return (
    <View
      style={[
        styles.page,
        { backgroundColor: palette.background, paddingTop: AndroidStatusBar.currentHeight ?? 0 },
      ]}
    >
      <StatusBar style="auto" />
      {account === undefined ? (
        <ActivityIndicator style={styles.loading} />
      ) : account === null ? (
        <ScrollView contentContainerStyle={styles.signIn}>
          <SignInForm />
        </ScrollView>
      ) : place.kind === 'account' ? (
        <AccountScreen account={account} onBack={back} />
      ) : (
        <FolderScreen
          // A new screen per folder: its list, scroll and search start afresh.
          key={`${places.length}:${place.id}`}
          account={account}
          folderId={place.id}
          title={place.name}
          onBack={back}
          onOpenFolder={(item) => push({ kind: 'folder', id: item.id, name: item.name })}
          onOpenAccount={() => push({ kind: 'account' })}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  loading: { flex: 1 },
  signIn: { flexGrow: 1, justifyContent: 'center', padding: space.xl },
});

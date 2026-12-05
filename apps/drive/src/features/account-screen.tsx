import type { IsmouAccount } from '@ismou-workspace/mobile-account';
import { AccountCard, Body, Stack, space } from '@ismou-workspace/mobile-ui';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Header } from './header';
import { texts } from './texts';

export function AccountScreen({ account, onBack }: { account: IsmouAccount; onBack?: () => void }) {
  return (
    <View style={styles.page}>
      <Header title={texts.account} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content}>
        <Stack gap={space.lg}>
          <AccountCard account={account} />
          <Body muted>{texts.storageHint}</Body>
        </Stack>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: space.xl },
});

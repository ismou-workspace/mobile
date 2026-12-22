import { useAppSession } from '@ismou-workspace/app-client';
import { useCapabilities } from '@ismou-workspace/artemis-contracts/client';
import { openIsmou } from '@ismou-workspace/mobile-account';
import { AccountAvatar, ListRow, notify, Text, useColors } from '@ismou-workspace/mobile-ui';
import { type Href, useRouter } from 'expo-router';
import {
  ArrowSquareOutIcon,
  BrainIcon,
  ChatsCircleIcon,
  type IconProps,
  PuzzlePieceIcon,
  ShieldCheckIcon,
} from 'phosphor-react-native';
import type { ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';
import { SettingsList } from '@/settings/settings-page';
import { useMessages } from '@/translations';

/** The account the settings are for: its picture, its name, its address. */
function AccountHeader() {
  const colors = useColors();
  const { account, coreUrl } = useAppSession();
  return (
    <View style={styles.header}>
      <AccountAvatar coreUrl={coreUrl} accountId={account.id} size={52} />
      <View style={styles.identity}>
        <Text style={styles.name} numberOfLines={1}>
          {account.name}
        </Text>
        <Text style={[styles.email, { color: colors.muted }]} numberOfLines={1}>
          {account.email}
        </Text>
      </View>
    </View>
  );
}

/** The settings' main page: the account, its pages, and signing out. */
export default function SettingsScreen() {
  const router = useRouter();
  const { administrator } = useAppSession();
  const t = useMessages();
  // Memory lives on the person's computer: without computers, there is none.
  const remembers = useCapabilities().data?.sandbox ?? false;

  const pages: { href: Href; label: string; icon: ComponentType<IconProps> }[] = [
    { href: '/settings/skills', label: t.settings.tabs.skills, icon: PuzzlePieceIcon },
    {
      href: '/settings/conversations',
      label: t.settings.tabs.conversations,
      icon: ChatsCircleIcon,
    },
  ];
  if (remembers) {
    pages.unshift({ href: '/settings/memory', label: t.settings.tabs.memory, icon: BrainIcon });
  }
  if (administrator) {
    pages.push({
      href: '/settings/admin',
      label: t.settings.tabs.administration,
      icon: ShieldCheckIcon,
    });
  }

  // Signing in and out is the Ismou app's: it signs every Ismou app of the phone in or out.
  const manageAccount = () => {
    openIsmou().catch(() => notify(t.account.openFailed));
  };

  return (
    <SettingsList>
      <AccountHeader />
      <View style={styles.rows}>
        {pages.map((page) => (
          <ListRow
            key={page.label}
            title={page.label}
            icon={page.icon}
            chevron
            onPress={() => router.push(page.href)}
          />
        ))}
      </View>
      <ListRow
        title={t.account.manage}
        description={t.account.manageDescription}
        icon={ArrowSquareOutIcon}
        onPress={manageAccount}
      />
    </SettingsList>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  identity: { flex: 1 },
  name: { fontSize: 17, fontWeight: '600' },
  email: { fontSize: 13 },
  rows: { gap: 8 },
});

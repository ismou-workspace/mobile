import { openApp } from '@ismou-workspace/mobile-account';
import { useNativePlatform } from '@ismou-workspace/mobile-platform';
import { Avatar, accountAvatarUri, Menu, Press } from '@ismou-workspace/mobile-ui';
import { GearIcon, SquaresFourIcon } from 'phosphor-react-native';
import { useState } from 'react';
import { useSessionHeaders } from './answers/image-answer';
import { useMessages } from './translations';
import { useOpenWeb } from './web';

/** The photo: the settings, on the web, and the Ismou app. */
export function AccountButton() {
  const t = useMessages().page;
  const { account } = useNativePlatform();
  const headers = useSessionHeaders();
  const openWeb = useOpenWeb();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Press onPress={() => setOpen(true)} accessibilityLabel={t.account}>
        <Avatar
          name={account.name}
          uri={headers && accountAvatarUri(account.server, account.accountId)}
          headers={headers}
          seed={account.accountId}
        />
      </Press>
      <Menu
        visible={open}
        onClose={() => setOpen(false)}
        items={[
          {
            label: t.settings,
            detail: t.onTheWeb,
            icon: GearIcon,
            onPress: () => openWeb('/settings'),
          },
          { label: t.ismouApp, icon: SquaresFourIcon, onPress: () => void openApp('ismou') },
        ]}
      />
    </>
  );
}

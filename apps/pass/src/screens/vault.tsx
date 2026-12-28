import type { Vault } from '@ismou-workspace/mobile-pass-vault';
import { IconButton, Menu, PageHead } from '@ismou-workspace/mobile-ui';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { DotsThreeIcon } from 'phosphor-react-native';
import { useState } from 'react';
import { useMessages } from '../translations';
import { useVaultData } from '../vault/data';
import { useActions } from '../vault/use-actions';
import { ItemsScreen } from './items-screen';
import { VaultDialog } from './vault-dialog';

/** One vault: its items, its name and colour, its deletion (at once, with Undo; the last one stays). */
export function VaultScreen() {
  const t = useMessages();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { vaults } = useVaultData();
  const actions = useActions();
  const [menu, setMenu] = useState(false);
  const [edited, setEdited] = useState<Vault | undefined>();
  const vault = vaults.find((entry) => entry.id === id);
  const last = vaults.length < 2;

  return (
    <>
      <ItemsScreen
        vaultId={id}
        head={
          <PageHead
            title={vault?.name ?? ''}
            path={t.words.vaults}
            onBack={() => router.back()}
            actions={
              <IconButton
                icon={DotsThreeIcon}
                variant="white"
                label={t.menu.more}
                onPress={() => setMenu(true)}
              />
            }
          />
        }
      />
      <Menu
        visible={menu}
        onClose={() => setMenu(false)}
        items={[
          { label: t.vaults.edit, onPress: () => setEdited(vault) },
          {
            label: t.vaults.delete,
            detail: last ? t.vaults.atLeastOne : undefined,
            disabled: last,
            danger: true,
            onPress: () => {
              router.back();
              void actions.deleteVault(id);
            },
          },
        ]}
      />
      <VaultDialog edited={edited} onClose={() => setEdited(undefined)} />
    </>
  );
}

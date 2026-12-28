import type { Vault } from '@ismou-workspace/mobile-pass-vault';
import { ItemMark, Row, Skeleton, tint } from '@ismou-workspace/mobile-ui';
import type { VaultColor } from '@ismou-workspace/pass-contracts/items';
import { useRouter } from 'expo-router';
import { FolderIcon, PlusIcon } from 'phosphor-react-native';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { vaultIdOf } from '../domain/list';
import { useMessages } from '../translations';
import { useVaultData } from '../vault/data';
import { VaultFrame } from './frame';
import { VaultDialog } from './vault-dialog';

/** As many as the server keeps (`VAULTS_MAX` of the contracts). */
const VAULTS_MAX = 100;

/** The vaults, with how many items each holds. */
export function VaultsScreen() {
  const t = useMessages().vaults;
  const router = useRouter();
  const { vaults, items } = useVaultData();
  const [creating, setCreating] = useState(false);
  const full = vaults.length >= VAULTS_MAX;

  const countOf = (vault: Vault) =>
    (items ?? []).filter((item) => !item.trashedAt && vaultIdOf(item, vaults) === vault.id).length;

  return (
    <VaultFrame place="vaults">
      <ScrollView contentContainerStyle={styles.content}>
        {items === null ? <Skeleton /> : null}
        {vaults.map((vault) => (
          <Row
            key={vault.id}
            media={<VaultMark color={vault.color as VaultColor} />}
            title={vault.name}
            detail={t.count(countOf(vault))}
            chevron
            onPress={() => router.push({ pathname: '/vaults/[id]', params: { id: vault.id } })}
          />
        ))}
        <Row
          media={<ItemMark title={t.new} icon={PlusIcon} />}
          title={t.new}
          detail={full ? t.atMost : undefined}
          disabled={full}
          onPress={() => setCreating(true)}
        />
      </ScrollView>
      <VaultDialog edited={creating ? null : undefined} onClose={() => setCreating(false)} />
    </VaultFrame>
  );
}

function VaultMark({ color }: { color: VaultColor }) {
  return (
    <View style={[styles.mark, { backgroundColor: tint(color).soft }]}>
      <FolderIcon size={24} color={tint(color).ink} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 8, paddingBottom: 16 },
  mark: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});

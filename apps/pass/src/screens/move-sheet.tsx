import { Menu } from '@ismou-workspace/mobile-ui';
import { useMessages } from '../translations';
import { useVaultData } from '../vault/data';

/** The vaults an item can be moved to. */
export function MoveSheet({
  visible,
  onClose,
  current,
  onMove,
}: {
  visible: boolean;
  onClose: () => void;
  /** The vault they are all in, ticked, if they share one. */
  current?: string;
  onMove: (vaultId: string) => void;
}) {
  const t = useMessages().selection;
  const { vaults } = useVaultData();
  return (
    <Menu
      visible={visible}
      onClose={onClose}
      title={t.moveTitle}
      items={vaults.map((vault) => ({
        label: vault.name,
        checked: vault.id === current,
        disabled: vault.id === current,
        onPress: () => onMove(vault.id),
      }))}
    />
  );
}

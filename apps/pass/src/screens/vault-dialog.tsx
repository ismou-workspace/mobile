import type { Vault } from '@ismou-workspace/mobile-pass-vault';
import { Dialog, Field, Swatches, Text, useToast } from '@ismou-workspace/mobile-ui';
import { VAULT_COLORS, type VaultColor } from '@ismou-workspace/pass-contracts/items';
import { useState } from 'react';
import { useMessages } from '../translations';
import { vault } from '../vault/bridge';
import { useVaultData } from '../vault/data';

/** A new vault (`edited` null), or a vault's name and colour. Closed when `edited` is undefined. */
export function VaultDialog({
  edited,
  onClose,
}: {
  edited: Vault | null | undefined;
  onClose: () => void;
}) {
  // Mounted anew for each vault, so the fields start from it.
  return edited === undefined ? null : (
    <Shown key={edited?.id ?? 'new'} edited={edited} onClose={onClose} />
  );
}

const colorOf = (value: string | undefined): VaultColor =>
  VAULT_COLORS.find((color) => color === value) ?? 'lilac';

function Shown({ edited, onClose }: { edited: Vault | null; onClose: () => void }) {
  const t = useMessages();
  const toast = useToast();
  const { reload } = useVaultData();
  const [name, setName] = useState(edited?.name ?? '');
  const [color, setColor] = useState(colorOf(edited?.color));
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!name.trim()) return setError(t.vaults.nameRequired);
    setBusy(true);
    try {
      await vault.saveVault({ id: edited?.id, name: name.trim(), color });
      await reload();
      onClose();
    } catch {
      toast({ message: t.actions.failed });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      visible
      onClose={onClose}
      title={edited ? t.vaults.edit : t.vaults.new}
      actions={[
        { label: t.vaults.cancel, variant: 'mist', onPress: onClose },
        {
          label: edited ? t.vaults.save : t.vaults.create,
          onPress: () => void save(),
          busy,
        },
      ]}
    >
      <Text>{t.vaults.text}</Text>
      <Field
        label={t.vaults.name}
        value={name}
        onChangeText={setName}
        maxLength={100}
        error={error}
      />
      <Swatches colours={VAULT_COLORS} value={color} onChange={setColor} />
    </Dialog>
  );
}

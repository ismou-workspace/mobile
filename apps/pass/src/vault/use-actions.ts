import type { ItemChange } from '@ismou-workspace/mobile-pass-vault';
import { confirm, useToast } from '@ismou-workspace/mobile-ui';
import { type DecryptedItem, duplicateOf } from '@ismou-workspace/pass-contracts/items';
import { type ChangedField, changesOf, inverseOf, usedChange } from '../domain/changes';
import { useMessages } from '../translations';
import { vault, vaultErrorCode } from './bridge';
import { useVaultData } from './data';

/**
 * What can be done to items: each acts at once and offers its inverse in a toast, but the deletions
 * for good, which are asked first.
 */
export function useActions() {
  const t = useMessages();
  const toast = useToast();
  const { vaults, items, reload } = useVaultData();
  const vaultName = (id: string) => vaults.find((entry) => entry.id === id)?.name ?? '';

  const failed = (error: unknown, undoing = false) => {
    const conflict = undoing && vaultErrorCode(error) === 'REVISION_CONFLICT';
    toast({ message: conflict ? t.actions.conflict : t.actions.failed });
    void reload();
  };

  const run = async (action: () => Promise<{ message: string; undo?: () => Promise<unknown> }>) => {
    try {
      const { message, undo } = await action();
      await reload();
      toast({
        message,
        undo: undo && (() => undo().then(reload, (error) => failed(error, true))),
      });
    } catch (error) {
      failed(error);
    }
  };

  /** A change to many items, undone by putting `field` back. */
  const change = (
    chosen: readonly DecryptedItem[],
    changes: ItemChange[],
    field: ChangedField,
    message: string,
  ) =>
    run(async () => {
      const saved = await vault.changeItems(changes);
      return { message, undo: () => vault.changeItems(inverseOf(chosen, saved, field)) };
    });

  const ask = (title: string, confirmLabel: string, onConfirm: () => Promise<unknown>) =>
    confirm({
      title,
      text: t.actions.irreversible,
      confirmLabel,
      cancelLabel: t.actions.cancel,
      danger: true,
      onConfirm: () => void onConfirm().then(reload, failed),
    });

  return {
    trash: (chosen: readonly DecryptedItem[]) =>
      change(
        chosen,
        changesOf(chosen, () => ({ trashed: true })),
        'trashed',
        t.actions.trashed(chosen.length),
      ),
    restore: (chosen: readonly DecryptedItem[]) =>
      change(
        chosen,
        changesOf(chosen, () => ({ trashed: false })),
        'trashed',
        t.actions.restored(chosen.length, vaultName(chosen[0]?.vaultId ?? '')),
      ),
    move: (chosen: readonly DecryptedItem[], vaultId: string) =>
      change(
        chosen,
        changesOf(chosen, () => ({ vaultId })),
        'vaultId',
        t.actions.moved(vaultName(vaultId)),
      ),
    setFavorite: (chosen: readonly DecryptedItem[], favorite: boolean) =>
      change(
        chosen,
        changesOf(chosen, (item) => ({ content: { ...item.content, favorite } })),
        'content',
        favorite ? t.actions.favorited : t.actions.unfavorited,
      ),
    duplicate: (item: DecryptedItem) =>
      run(async () => {
        const copy = duplicateOf(item.content, t.actions.copySuffix);
        const made = await vault.createItem(copy.type, copy, item.vaultId);
        return { message: t.actions.duplicated, undo: () => vault.deleteItem(made.id) };
      }),
    remove: (chosen: readonly DecryptedItem[]) =>
      ask(
        chosen.length === 1
          ? t.actions.deleteOne(chosen[0]?.content.title || t.list.untitled)
          : t.actions.deleteMany(chosen.length),
        t.actions.delete,
        () => vault.deleteItems(chosen.map(({ id }) => id)),
      ),
    emptyTrash: () => ask(t.actions.emptyTrash, t.actions.emptyConfirm, vault.emptyTrash),
    deleteVault: (id: string) =>
      run(async () => {
        const deleted = vaults.find((entry) => entry.id === id);
        const { items: trashed } = await vault.deleteVault(id);
        return {
          message: t.actions.vaultDeleted(deleted?.name ?? '', trashed.length),
          undo: deleted && (() => vault.restoreVault(deleted, trashed)),
        };
      }),
    /** A copy or an opening: kept quietly, for the lists' order. */
    markUsed: (id: string) => {
      const item = items?.find((entry) => entry.id === id);
      const used = item && usedChange(item);
      if (used) void vault.changeItems([used]).then(reload, () => undefined);
    },
    /** Copies a secret, which leaves the clipboard by itself. */
    copy: (value: string, message = t.list.copied) =>
      vault.copySecret(value).then(
        () => toast({ message }),
        () => toast({ message: t.actions.failed }),
      ),
  };
}

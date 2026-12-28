import { SelectionBar } from '@ismou-workspace/mobile-ui';
import { ArrowCounterClockwiseIcon, FolderIcon, StarIcon, TrashIcon } from 'phosphor-react-native';
import { useState } from 'react';
import { useMessages } from '../translations';
import { useVaultData } from '../vault/data';
import { useActions } from '../vault/use-actions';
import { MoveSheet } from './move-sheet';
import type { Selection } from './use-selection';

/** In place of the bar while items are picked. */
export function SelectionActions({ selection, trash }: { selection: Selection; trash?: boolean }) {
  const t = useMessages().selection;
  const actions = useActions();
  const { vaults } = useVaultData();
  const [moving, setMoving] = useState(false);
  const { chosen, clear } = selection;
  const then = (action: () => void) => () => {
    action();
    clear();
  };
  const allFavorites = chosen.every((item) => item.content.favorite);

  return (
    <>
      <SelectionBar
        count={chosen.length}
        onClose={clear}
        actions={
          trash
            ? [
                {
                  icon: ArrowCounterClockwiseIcon,
                  label: t.restore,
                  onPress: then(() => void actions.restore(chosen)),
                },
                {
                  icon: TrashIcon,
                  label: t.delete,
                  danger: true,
                  onPress: then(() => actions.remove(chosen)),
                },
              ]
            : [
                {
                  icon: StarIcon,
                  label: t.favorite,
                  onPress: then(() => void actions.setFavorite(chosen, !allFavorites)),
                },
                ...(vaults.length > 1
                  ? [{ icon: FolderIcon, label: t.move, onPress: () => setMoving(true) }]
                  : []),
                {
                  icon: TrashIcon,
                  label: t.trash,
                  onPress: then(() => void actions.trash(chosen)),
                },
              ]
        }
      />
      <MoveSheet
        visible={moving}
        onClose={() => setMoving(false)}
        onMove={(vaultId) => {
          void actions.move(chosen, vaultId);
          clear();
        }}
      />
    </>
  );
}

import {
  type DriveItem,
  openItem,
  renameItem,
  shareItem,
  trashItem,
} from '@ismou-workspace/mobile-drive-provider';
import {
  ActionSheet,
  ArrowSquareOut,
  messages,
  PencilSimple,
  ShareNetwork,
  type SheetAction,
  showToast,
  Text,
  TextSheet,
  Trash,
} from '@ismou-workspace/mobile-ui';
import { useRouter } from 'expo-router';
import { type ReactNode, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { detailsOf, ItemIcon } from './item-row';
import { texts } from './texts';

type Failure = { code?: string; message?: string };

/** What went wrong, in words people read. */
export const messageOf = (error: unknown) => {
  const failure = error as Failure;
  return failure.code === 'NO_APP' ? texts.noApp : (failure.message ?? messages.failed);
};

/** Opens a folder of the drive: a screen pushed over this one. */
export function useOpenFolder() {
  const router = useRouter();
  return (folder: DriveItem) =>
    router.push({
      pathname: '/folder/[id]',
      params: { id: folder.id, name: folder.name, writable: folder.canWrite ? '1' : '0' },
    });
}

/**
 * Pressing an item (a folder opens, a file opens in an app of the phone) and its menu: open,
 * share, rename, move to the trash. `changed` runs after a change, to list again.
 */
export function useItemActions(changed: () => void): {
  press: (item: DriveItem) => void;
  showMenu: (item: DriveItem) => void;
  sheets: ReactNode;
} {
  const openFolder = useOpenFolder();
  const [menu, setMenu] = useState<DriveItem | null>(null);
  const [renaming, setRenaming] = useState<DriveItem | null>(null);
  // The item stays drawn while its sheet slides away.
  const [shown, setShown] = useState<DriveItem | null>(null);
  useEffect(() => {
    if (menu) setShown(menu);
  }, [menu]);

  const attempt = (action: () => Promise<unknown>, done?: string) =>
    action()
      .then(() => {
        if (done) showToast(done, 'success');
        changed();
      })
      .catch((error) => showToast(messageOf(error), 'danger'));

  const press = (item: DriveItem) =>
    item.kind === 'folder' ? openFolder(item) : void attempt(() => openItem(item.id));

  const actionsOf = (item: DriveItem): SheetAction[] => [
    { label: texts.open, icon: ArrowSquareOut, onPress: () => press(item) },
    ...(item.kind === 'file'
      ? [
          {
            label: texts.share,
            icon: ShareNetwork,
            onPress: () => void attempt(() => shareItem(item.id)),
          },
        ]
      : []),
    ...(item.canWrite
      ? [
          { label: texts.rename, icon: PencilSimple, onPress: () => setRenaming(item) },
          {
            label: texts.trash,
            icon: Trash,
            destructive: true,
            onPress: () => void attempt(() => trashItem(item.id), texts.trashed(item.name)),
          },
        ]
      : []),
  ];

  const sheets = (
    <>
      <ActionSheet
        open={menu !== null}
        onClose={() => setMenu(null)}
        header={shown ? <ItemHeader item={shown} /> : null}
        actions={shown ? actionsOf(shown) : []}
      />
      <TextSheet
        open={renaming !== null}
        title={texts.rename}
        label={texts.newName}
        initial={renaming?.name ?? ''}
        submit={texts.save}
        onSubmit={(name) =>
          renaming ? attempt(() => renameItem(renaming.id, name)) : Promise.resolve()
        }
        onClose={() => setRenaming(null)}
      />
    </>
  );

  return { press, showMenu: setMenu, sheets };
}

/** Who a menu is about: the item's icon, name and details. */
function ItemHeader({ item }: { item: DriveItem }) {
  return (
    <View style={styles.header}>
      <ItemIcon item={item} size={44} />
      <View style={styles.headerText}>
        <Text variant="label" numberOfLines={2}>
          {item.name}
        </Text>
        {detailsOf(item) ? (
          <Text variant="small" tone="muted" numberOfLines={1}>
            {detailsOf(item)}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerText: { flex: 1, minWidth: 0 },
});

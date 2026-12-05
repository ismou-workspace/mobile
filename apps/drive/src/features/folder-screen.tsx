import type { IsmouAccount } from '@ismou-workspace/mobile-account';
import {
  createFolder,
  type DriveItem,
  listItems,
  openItem,
  renameItem,
  searchItems,
  shareItem,
  trashItem,
  uploadFile,
} from '@ismou-workspace/mobile-drive-provider';
import { Body, ErrorText, Field, messages, space, usePalette } from '@ismou-workspace/mobile-ui';
import { getDocumentAsync } from 'expo-document-picker';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  ToastAndroid,
  View,
} from 'react-native';
import { AccountButton, Header, HeaderButton } from './header';
import { ItemRow } from './item-row';
import { ActionSheet, NameSheet, type SheetAction } from './sheets';
import { texts } from './texts';

type Failure = { code?: string; message?: string };

const messageOf = (error: Failure) =>
  error.code === 'NO_APP' ? texts.noApp : (error.message ?? messages.failed);

/** A folder of the drive, or (`null`) its top and what is shared with the account. */
export function FolderScreen({
  account,
  folderId,
  title,
  onBack,
  onOpenFolder,
  onOpenAccount,
}: {
  account: IsmouAccount;
  folderId: string | null;
  title?: string;
  onBack?: () => void;
  onOpenFolder: (folder: DriveItem) => void;
  onOpenAccount: () => void;
}) {
  const palette = usePalette();
  const [items, setItems] = useState<DriveItem[]>();
  const [refreshing, setRefreshing] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState<string>();
  const [selected, setSelected] = useState<DriveItem | null>(null);
  const [adding, setAdding] = useState(false);
  const [naming, setNaming] = useState<'folder' | DriveItem | null>(null);

  const searching = folderId === null && query.trim().length > 0;

  const load = useCallback(async () => {
    try {
      setItems(searching ? await searchItems(query.trim()) : await listItems(folderId));
      setFailure(undefined);
    } catch (error) {
      setFailure(messageOf(error as Failure));
    }
  }, [folderId, query, searching]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), searching ? 300 : 0);
    return () => clearTimeout(timer);
  }, [load, searching]);

  const refresh = () => {
    setRefreshing(true);
    void load().finally(() => setRefreshing(false));
  };

  /** Runs an action, telling what went wrong, then lists again. */
  const run = async (action: () => Promise<unknown>, doing?: string) => {
    setBusy(doing);
    try {
      await action();
    } catch (error) {
      ToastAndroid.show(messageOf(error as Failure), ToastAndroid.LONG);
    } finally {
      setBusy(undefined);
      await load();
    }
  };

  const press = (item: DriveItem) =>
    item.kind === 'folder' ? onOpenFolder(item) : void run(() => openItem(item.id));

  const upload = async () => {
    const picked = await getDocumentAsync({ copyToCacheDirectory: false, multiple: true });
    if (picked.canceled) return;
    for (const file of picked.assets) {
      await run(
        () => uploadFile(folderId, { uri: file.uri, name: file.name, mimeType: file.mimeType }),
        texts.uploading(file.name),
      );
    }
  };

  const actionsOf = (item: DriveItem): SheetAction[] => [
    { label: texts.open, onPress: () => press(item) },
    ...(item.kind === 'file'
      ? [{ label: texts.share, onPress: () => void run(() => shareItem(item.id)) }]
      : []),
    ...(item.canWrite
      ? [
          { label: texts.rename, onPress: () => setNaming(item) },
          {
            label: texts.trash,
            destructive: true,
            onPress: () =>
              void run(async () => {
                await trashItem(item.id);
                ToastAndroid.show(texts.trashed(item.name), ToastAndroid.SHORT);
              }),
          },
        ]
      : []),
  ];

  return (
    <View style={styles.page}>
      <Header title={title ?? texts.drive} onBack={onBack}>
        <HeaderButton label={texts.add} glyph="＋" onPress={() => setAdding(true)} />
        {folderId === null ? <AccountButton account={account} onPress={onOpenAccount} /> : null}
      </Header>
      {folderId === null ? (
        <View style={styles.search}>
          <Field
            placeholder={texts.search}
            accessibilityLabel={texts.search}
            value={query}
            onChangeText={setQuery}
            returnKeyType="search"
          />
        </View>
      ) : null}
      {busy ? (
        <View style={[styles.banner, { backgroundColor: palette.surface }]}>
          <ActivityIndicator size="small" />
          <Body>{busy}</Body>
        </View>
      ) : null}
      {failure ? (
        <View style={styles.message}>
          <ErrorText>{failure}</ErrorText>
        </View>
      ) : null}
      {items === undefined && !failure ? (
        <ActivityIndicator style={styles.loading} />
      ) : (
        <FlatList
          data={items ?? []}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <ItemRow
              item={item}
              onPress={() => press(item)}
              onLongPress={() => setSelected(item)}
            />
          )}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
          ListEmptyComponent={
            failure ? undefined : (
              <View style={styles.message}>
                <Body muted>{texts.empty}</Body>
              </View>
            )
          }
        />
      )}
      <ActionSheet
        title={selected?.name ?? null}
        actions={selected ? actionsOf(selected) : []}
        onClose={() => setSelected(null)}
      />
      <ActionSheet
        title={adding ? texts.add : null}
        actions={[
          { label: texts.newFolder, onPress: () => setNaming('folder') },
          { label: texts.upload, onPress: () => void upload() },
        ]}
        onClose={() => setAdding(false)}
      />
      <NameSheet
        title={naming === null ? null : naming === 'folder' ? texts.newFolder : texts.rename}
        label={naming === 'folder' ? texts.folderName : texts.newName}
        initial={naming === null || naming === 'folder' ? '' : naming.name}
        submit={naming === 'folder' ? texts.create : texts.save}
        onSubmit={(name) =>
          run(() =>
            naming === 'folder'
              ? createFolder(folderId, name)
              : naming
                ? renameItem(naming.id, name)
                : Promise.resolve(),
          )
        }
        onClose={() => setNaming(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  search: { paddingHorizontal: space.lg, paddingBottom: space.sm },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginHorizontal: space.lg,
    padding: space.md,
    borderRadius: 12,
  },
  message: { padding: space.xl, alignItems: 'center' },
  loading: { marginTop: space.xxl },
});

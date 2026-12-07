import {
  createFolder,
  type DriveItem,
  listItems,
  uploadFile,
} from '@ismou-workspace/mobile-drive-provider';
import {
  ActionSheet,
  Alert,
  Button,
  EmptyState,
  Fab,
  FolderOpen,
  FolderPlus,
  IconButton,
  MagnifyingGlass,
  messages,
  Panel,
  Plus,
  RowSkeleton,
  Screen,
  showToast,
  space,
  TextSheet,
  UploadSimple,
  Users,
  useEndInset,
  useTheme,
  WarningCircle,
} from '@ismou-workspace/mobile-ui';
import { getDocumentAsync } from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { messageOf, useItemActions } from './item-actions';
import { ItemRow } from './item-row';
import { texts } from './texts';

export type FolderViewProps = {
  /** The folder, or `null`: the top of the drive and what is shared with the account. */
  folderId: string | null;
  /** At the top: the account's own items, or those shared with it. */
  only?: 'mine' | 'shared';
  title: string;
  /** Things can be added to it: the FAB. */
  writable: boolean;
  onBack?: () => void;
  onMenu?: () => void;
};

/** A folder of the drive: its items, and adding to it (a folder, files). */
export function FolderView({ folderId, only, title, writable, onBack, onMenu }: FolderViewProps) {
  const router = useRouter();
  const { primary } = useTheme();
  const endInset = useEndInset(96);
  const [items, setItems] = useState<DriveItem[]>();
  const [failure, setFailure] = useState<string>();
  const [refreshing, setRefreshing] = useState(false);
  const [uploading, setUploading] = useState<string>();
  const [adding, setAdding] = useState(false);
  const [naming, setNaming] = useState(false);

  const load = useCallback(async () => {
    try {
      const listed = await listItems(folderId);
      setItems(
        only === undefined ? listed : listed.filter((item) => item.shared === (only === 'shared')),
      );
      setFailure(undefined);
    } catch (error) {
      setFailure(messageOf(error));
    }
  }, [folderId, only]);

  useEffect(() => {
    void load();
  }, [load]);

  const { press, showMenu, sheets } = useItemActions(() => void load());

  const refresh = () => {
    setRefreshing(true);
    void load().finally(() => setRefreshing(false));
  };

  const upload = async () => {
    const picked = await getDocumentAsync({ copyToCacheDirectory: false, multiple: true });
    if (picked.canceled) return;
    let done = 0;
    for (const file of picked.assets) {
      setUploading(texts.uploading(file.name));
      try {
        await uploadFile(folderId, { uri: file.uri, name: file.name, mimeType: file.mimeType });
        done++;
      } catch (error) {
        showToast(messageOf(error), 'danger');
      }
    }
    setUploading(undefined);
    if (done > 0) showToast(texts.uploaded(done), 'success');
    await load();
  };

  const empty =
    only === 'shared'
      ? { icon: Users, title: texts.emptyShared, description: texts.emptySharedHint }
      : {
          icon: FolderOpen,
          title: folderId === null ? texts.emptyDrive : texts.emptyFolder,
          description: writable ? texts.emptyFolderHint : undefined,
        };

  return (
    <Screen
      title={title}
      onBack={onBack}
      onMenu={onMenu}
      actions={
        folderId === null ? (
          <IconButton
            icon={MagnifyingGlass}
            label={texts.search}
            onPress={() => router.push('/search')}
          />
        ) : undefined
      }
    >
      <Panel>
        <FlatList
          data={items ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[styles.list, { paddingBottom: endInset }]}
          renderItem={({ item }) => (
            <ItemRow item={item} onPress={() => press(item)} onMore={() => showMenu(item)} />
          )}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} colors={[primary.solid]} />
          }
          ListHeaderComponent={
            uploading || failure ? (
              <View style={styles.notes}>
                {uploading ? <Alert tone="info" busy title={uploading} /> : null}
                {failure ? (
                  <Alert
                    tone="danger"
                    icon={WarningCircle}
                    title={texts.loadFailed}
                    description={failure}
                    action={
                      <Button
                        label={messages.tryAgain}
                        size="sm"
                        variant="outline"
                        onPress={refresh}
                      />
                    }
                  />
                ) : null}
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            items === undefined ? (
              failure ? undefined : (
                <View>
                  {[0, 1, 2, 3, 4, 5].map((it) => (
                    <RowSkeleton key={it} />
                  ))}
                </View>
              )
            ) : (
              <EmptyState {...empty} />
            )
          }
        />
        {writable ? <Fab icon={Plus} label={texts.add} onPress={() => setAdding(true)} /> : null}
      </Panel>
      {sheets}
      <ActionSheet
        open={adding}
        onClose={() => setAdding(false)}
        actions={[
          { label: texts.newFolder, icon: FolderPlus, onPress: () => setNaming(true) },
          { label: texts.upload, icon: UploadSimple, onPress: () => void upload() },
        ]}
      />
      <TextSheet
        open={naming}
        title={texts.newFolder}
        label={texts.folderName}
        initial=""
        submit={texts.create}
        onSubmit={(name) =>
          createFolder(folderId, name)
            .then(() => {
              showToast(texts.created(name), 'success');
              return load();
            })
            .catch((error) => showToast(messageOf(error), 'danger'))
        }
        onClose={() => setNaming(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.sm, flexGrow: 1 },
  notes: { gap: space.sm, paddingBottom: space.sm },
});

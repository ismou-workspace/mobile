import { Empty, IconButton, PageHead, Skeleton } from '@ismou-workspace/mobile-ui';
import { useRouter } from 'expo-router';
import { TrashIcon } from 'phosphor-react-native';
import { ScrollView, StyleSheet } from 'react-native';
import { daysLeft, trashedItems } from '../domain/list';
import { useMessages } from '../translations';
import { useVaultData } from '../vault/data';
import { useActions } from '../vault/use-actions';
import { VaultFrame } from './frame';
import { ItemRows } from './item-rows';
import { SelectionActions } from './selection-actions';
import { useSelection } from './use-selection';

/** What was deleted, for 30 days: restored, or deleted for good. */
export function TrashScreen() {
  const t = useMessages();
  const router = useRouter();
  const { items } = useVaultData();
  const actions = useActions();
  const trashed = trashedItems(items ?? []);
  const selection = useSelection(trashed);

  return (
    <VaultFrame
      head={
        <PageHead
          title={t.menu.trash}
          sentence={t.list.emptyTrash.text}
          onBack={() => router.back()}
          actions={
            trashed.length ? (
              <IconButton
                icon={TrashIcon}
                variant="white"
                label={t.actions.emptyConfirm}
                onPress={actions.emptyTrash}
              />
            ) : undefined
          }
        />
      }
      selection={selection.active ? <SelectionActions selection={selection} trash /> : undefined}
    >
      <ScrollView contentContainerStyle={styles.content}>
        {items === null ? (
          <Skeleton />
        ) : trashed.length ? (
          <ItemRows
            items={trashed}
            selection={selection}
            trash
            detail={(item) => t.list.deletedIn(daysLeft(item.trashedAt ?? ''))}
          />
        ) : (
          <Empty title={t.list.emptyTrash.title} text={t.list.emptyTrash.text} />
        )}
      </ScrollView>
    </VaultFrame>
  );
}

const styles = StyleSheet.create({ content: { paddingHorizontal: 8, paddingBottom: 16 } });

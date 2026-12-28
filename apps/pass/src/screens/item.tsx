import {
  Empty,
  IconButton,
  Link,
  Menu,
  Notice,
  PageHead,
  Skeleton,
  Text,
  useToast,
} from '@ismou-workspace/mobile-ui';
import {
  appOf,
  type DecryptedItem,
  generate,
  type ItemContent,
  rememberGenerated,
} from '@ismou-workspace/pass-contracts/items';
import { useLocale } from '@ismou-workspace/translations/react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { DotsThreeIcon, PencilSimpleIcon, StarIcon } from 'phosphor-react-native';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { daysLeft } from '../domain/list';
import { languageOf } from '../domain/passphrase';
import { useMessages } from '../translations';
import { vault } from '../vault/bridge';
import { useVaultData } from '../vault/data';
import { useActions } from '../vault/use-actions';
import { VaultFrame } from './frame';
import { ItemAlertNotice } from './item-alert';
import { LargeType, PreviousPasswords } from './item-dialogs';
import { ItemValues } from './item-values';
import { MoveSheet } from './move-sheet';

const YEAR_MS = 365 * 24 * 60 * 60 * 1000;

export function ItemScreen() {
  const t = useMessages();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { items } = useVaultData();
  const item = items?.find((entry) => entry.id === id);

  if (item) return <Shown item={item} />;
  return (
    <VaultFrame head={<PageHead title="" onBack={() => router.back()} />}>
      {items === null ? <Skeleton /> : <Empty title={t.list.gone.title} text={t.list.gone.text} />}
    </VaultFrame>
  );
}

function Shown({ item }: { item: DecryptedItem }) {
  const t = useMessages();
  const locale = useLocale();
  const router = useRouter();
  const toast = useToast();
  const actions = useActions();
  const { vaults, settings, reload, saveSettings } = useVaultData();
  const [open, setOpen] = useState<'menu' | 'move' | 'large' | 'history' | null>(null);
  const close = () => setOpen(null);
  const content = item.content;
  const trashed = item.trashedAt !== null;
  const title = content.title || t.list.untitled;
  const edit = () => router.push({ pathname: '/item/form', params: { id: item.id } });

  // Opening an item counts as using it.
  useEffect(() => {
    actions.markUsed(item.id);
  }, [item.id]);

  /** Saves new content over the revision shown, with Undo putting the former one back. */
  const replace = async (next: ItemContent, message: string) => {
    try {
      const saved = await vault.updateItem(item.id, next, item.revision);
      await reload();
      toast({
        message,
        undo: () =>
          vault
            .updateItem(item.id, content, saved.revision)
            .then(reload, () => toast({ message: t.actions.conflict })),
      });
    } catch {
      toast({ message: t.actions.failed });
      void reload();
    }
  };

  const changePassword = async () => {
    if (content.type !== 'login') return;
    const password = generate(settings.generator, languageOf(locale));
    await replace({ ...content, password }, t.item.changed);
    await saveSettings((current) => rememberGenerated(current, password)).catch(() => undefined);
  };

  const stopApp = (packageName: string) => {
    if (content.type !== 'login') return;
    const urls = content.urls.filter((url) => appOf(url) !== packageName);
    void replace({ ...content, urls }, t.item.stoppedApp);
  };

  const date = (value: string) => new Date(value).toLocaleDateString(locale);
  const password = content.type === 'login' ? content.password : '';
  const history = content.type === 'login' ? content.passwordHistory : [];
  const vaultName =
    vaults.length > 1 ? vaults.find((entry) => entry.id === item.vaultId)?.name : undefined;
  const lastUsed = content.lastUsedAt;

  return (
    <VaultFrame
      head={
        <PageHead
          title={title}
          path={t.types[content.type]}
          onBack={() => router.back()}
          actions={
            trashed ? (
              <IconButton
                icon={DotsThreeIcon}
                variant="white"
                label={t.menu.more}
                onPress={() => setOpen('menu')}
              />
            ) : (
              <>
                <IconButton
                  icon={StarIcon}
                  variant="white"
                  filled={content.favorite}
                  label={content.favorite ? t.item.removeFavorite : t.item.addFavorite}
                  onPress={() => void actions.setFavorite([item], !content.favorite)}
                />
                <IconButton
                  icon={PencilSimpleIcon}
                  variant="white"
                  label={t.item.edit}
                  onPress={edit}
                />
                <IconButton
                  icon={DotsThreeIcon}
                  variant="white"
                  label={t.menu.more}
                  onPress={() => setOpen('menu')}
                />
              </>
            )
          }
        />
      }
    >
      <ScrollView contentContainerStyle={styles.content}>
        {trashed ? (
          <Notice
            text={t.item.inTrash(date(item.trashedAt ?? ''), daysLeft(item.trashedAt ?? ''))}
            action={{ label: t.item.restore, onPress: () => void actions.restore([item]) }}
          />
        ) : (
          <ItemAlertNotice item={item} onChange={() => void changePassword()} />
        )}
        <ItemValues
          item={item}
          vaultName={vaultName}
          onEdit={trashed ? undefined : edit}
          onStopApp={stopApp}
        />
        {isEmpty(content) ? <Empty title={t.item.empty} /> : null}
        <View style={styles.foot}>
          <Text variant="small">
            {t.item.history(
              date(item.createdAt),
              item.updatedAt === item.createdAt ? null : date(item.updatedAt),
            )}
            {lastUsed ? ` ${t.item.lastUsed(date(lastUsed))}` : ''}
            {Date.now() - Date.parse(lastUsed ?? item.updatedAt) > YEAR_MS
              ? ` ${t.item.notUsed}`
              : ''}
          </Text>
          {history.length ? (
            <Link label={t.item.previous(history.length)} onPress={() => setOpen('history')} />
          ) : null}
        </View>
      </ScrollView>
      <Menu
        visible={open === 'menu'}
        onClose={close}
        items={
          trashed
            ? [{ label: t.item.delete, danger: true, onPress: () => actions.remove([item]) }]
            : [
                ...(password ? [{ label: t.item.largeType, onPress: () => setOpen('large') }] : []),
                { label: t.item.duplicate, onPress: () => void actions.duplicate(item) },
                ...(vaults.length > 1
                  ? [{ label: t.item.moveTo, onPress: () => setOpen('move') }]
                  : []),
                {
                  label: t.item.trash,
                  danger: true,
                  onPress: () => {
                    void actions.trash([item]);
                    router.back();
                  },
                },
              ]
        }
      />
      <MoveSheet
        visible={open === 'move'}
        onClose={close}
        current={item.vaultId}
        onMove={(vaultId) => void actions.move([item], vaultId)}
      />
      {open === 'large' ? (
        <LargeType password={password} onClose={close} onCopy={() => void actions.copy(password)} />
      ) : null}
      {open === 'history' ? (
        <PreviousPasswords
          history={history}
          onClose={close}
          onCopy={(value) => void actions.copy(value)}
        />
      ) : null}
    </VaultFrame>
  );
}

/** Nothing but a title. */
function isEmpty(content: ItemContent): boolean {
  const { type, title, favorite, lastUsedAt, ...rest } = content;
  return Object.values(rest).every((value) => !value || (Array.isArray(value) && !value.length));
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 8, paddingBottom: 16, gap: 8 },
  foot: { paddingHorizontal: 8, paddingTop: 8, gap: 8 },
});

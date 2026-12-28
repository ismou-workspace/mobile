import { IsmouLauncher } from '@ismou-workspace/mobile-platform';
import {
  AppPage,
  Bar,
  Empty,
  IconButton,
  Menu,
  Notice,
  useToast,
  Words,
} from '@ismou-workspace/mobile-ui';
import { ITEM_TYPES, type ItemType } from '@ismou-workspace/pass-contracts/items';
import { useRouter } from 'expo-router';
import {
  CreditCardIcon,
  DotsThreeIcon,
  FolderPlusIcon,
  GearIcon,
  IdentificationCardIcon,
  KeyIcon,
  LockIcon,
  NoteIcon,
  PasswordIcon,
  PlusIcon,
  TrashIcon,
} from 'phosphor-react-native';
import { type ReactNode, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { listedItems } from '../domain/list';
import { useMessages } from '../translations';
import { vault } from '../vault/bridge';
import { useVaultData } from '../vault/data';
import { useGate } from '../vault/vault-gate';
import { ItemRows } from './item-rows';
import { VaultDialog } from './vault-dialog';

export type Place = 'all' | 'vaults' | 'health';

export const TYPE_ICONS = {
  login: KeyIcon,
  card: CreditCardIcon,
  identity: IdentificationCardIcon,
  note: NoteIcon,
} satisfies Record<ItemType, unknown>;

/**
 * The frame of Pass's places: their words (or a page's head), the ⋯ menu, and the bar, whose search
 * shows its results in place of the page and whose + makes an item or a vault.
 */
export function VaultFrame({
  place,
  head,
  selection,
  vaultId,
  children,
}: {
  place?: Place;
  head?: ReactNode;
  /** The selection bar, in place of the bar. */
  selection?: ReactNode;
  /** Where "+" puts a new item. */
  vaultId?: string;
  children: ReactNode;
}) {
  const t = useMessages();
  const router = useRouter();
  const toast = useToast();
  const { browsing } = useGate();
  const { items } = useVaultData();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<'menu' | 'add' | 'apps' | null>(null);
  const [newVault, setNewVault] = useState(false);
  const close = () => setOpen(null);

  const results = query.trim() ? listedItems(items ?? [], { query }) : null;
  const found = results ? [...results.favorites, ...results.others] : [];

  const lock = () => void vault.lock().catch(() => toast({ message: t.actions.failed }));

  return (
    <>
      <AppPage
        head={head}
        words={
          place && !browsing ? (
            <Words
              places={[
                { id: 'all', label: t.words.all },
                { id: 'vaults', label: t.words.vaults },
                { id: 'health', label: t.words.health },
              ]}
              current={place}
              onSelect={(next) => router.replace(next === 'all' ? '/' : `/${next as Place}`)}
            />
          ) : undefined
        }
        account={
          place && !browsing ? (
            <IconButton icon={DotsThreeIcon} label={t.menu.more} onPress={() => setOpen('menu')} />
          ) : undefined
        }
        bar={
          selection ?? (
            <Bar
              app="pass"
              appLabel={t.app.apps}
              onApp={() => setOpen('apps')}
              value={query}
              onChangeText={setQuery}
              placeholder={t.bar.search}
              action={
                browsing
                  ? undefined
                  : { icon: PlusIcon, label: t.bar.add, onPress: () => setOpen('add') }
              }
            />
          )
        }
      >
        {results ? (
          <ScrollView contentContainerStyle={styles.results} keyboardShouldPersistTaps="handled">
            {found.length ? (
              <ItemRows items={found} />
            ) : (
              <Empty
                title={t.list.noResults(query.trim())}
                text={t.list.noResultsText}
                action={{ label: t.list.clearSearch, onPress: () => setQuery('') }}
              />
            )}
          </ScrollView>
        ) : (
          <>
            {browsing ? <Browsing /> : null}
            {children}
          </>
        )}
      </AppPage>
      <Menu
        visible={open === 'menu'}
        onClose={close}
        items={[
          {
            label: t.menu.generator,
            icon: PasswordIcon,
            onPress: () => router.push('/generator'),
          },
          { label: t.menu.trash, icon: TrashIcon, onPress: () => router.push('/trash') },
          { label: t.menu.settings, icon: GearIcon, onPress: () => router.push('/settings') },
          { label: t.menu.lock, icon: LockIcon, onPress: lock },
        ]}
      />
      <Menu
        visible={open === 'add'}
        onClose={close}
        title={t.bar.newTitle}
        items={[
          ...ITEM_TYPES.map((type) => ({
            label: t.types[type],
            icon: TYPE_ICONS[type],
            onPress: () =>
              router.push({
                pathname: '/item/form',
                params: { type, ...(vaultId ? { vault: vaultId } : {}) },
              }),
          })),
          { label: t.bar.vault, icon: FolderPlusIcon, onPress: () => setNewVault(true) },
        ]}
      />
      <VaultDialog edited={newVault ? null : undefined} onClose={() => setNewVault(false)} />
      <IsmouLauncher visible={open === 'apps'} onClose={close} />
    </>
  );
}

function Browsing() {
  const t = useMessages().list;
  const { requestUnlock } = useGate();
  return <Notice text={t.namesOnly} action={{ label: t.unlock, onPress: requestUnlock }} />;
}

const styles = StyleSheet.create({ results: { paddingHorizontal: 8, paddingBottom: 16 } });

import { Empty, GroupTitle, Notice, Skeleton, TypeFilter } from '@ismou-workspace/mobile-ui';
import { ITEM_TYPES, type ItemType } from '@ismou-workspace/pass-contracts/items';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Linking, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { listedItems } from '../domain/list';
import { useMessages } from '../translations';
import { useVaultData } from '../vault/data';
import { useWebUrl } from '../vault/use-web-url';
import { useGate } from '../vault/vault-gate';
import { TYPE_ICONS, VaultFrame } from './frame';
import { GettingStarted } from './getting-started';
import { ItemRows } from './item-rows';
import { SelectionActions } from './selection-actions';
import { useSelection } from './use-selection';

/** A list of items with its type pills: everything (the start page), or one vault's. */
export function ItemsScreen({ vaultId, head }: { vaultId?: string; head?: ReactNode }) {
  const t = useMessages();
  const { browsing } = useGate();
  const { items, settings, unreadable, offline, failed, reload } = useVaultData();
  const [type, setType] = useState<ItemType | 'all'>('all');
  const { favorites, others } = listedItems(items ?? [], {
    vaultId,
    type: type === 'all' ? undefined : type,
  });
  const selection = useSelection(items ?? []);
  const openWeb = useWebUrl();
  const empty = favorites.length + others.length === 0;

  return (
    <VaultFrame
      place={vaultId ? undefined : 'all'}
      head={head}
      vaultId={vaultId}
      selection={selection.active ? <SelectionActions selection={selection} /> : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={false} onRefresh={() => void reload()} />}
      >
        {offline ? <Notice text={t.list.offline} /> : null}
        {unreadable ? (
          <Notice title={t.list.unreadable.title(unreadable)} text={t.list.unreadable.text} />
        ) : null}
        {settings.recoveryKeyUsedAt && !vaultId ? (
          <Notice
            tone="butter"
            title={t.list.recoveryUsed.title}
            text={t.list.recoveryUsed.text}
            action={{
              label: t.list.recoveryUsed.action,
              onPress: () => void Linking.openURL(openWeb),
            }}
          />
        ) : null}
        {!vaultId && !browsing ? <GettingStarted /> : null}
        <TypeFilter
          label={t.filter.label}
          value={type}
          onChange={setType}
          options={[
            { value: 'all', label: t.filter.all },
            ...ITEM_TYPES.map((value) => ({
              value,
              label: t.filter[value],
              icon: TYPE_ICONS[value],
            })),
          ]}
        />
        {items === null ? (
          failed ? (
            <Empty
              title={t.list.notLoaded.title}
              text={t.list.notLoaded.text}
              action={{ label: t.list.notLoaded.retry, onPress: () => void reload() }}
            />
          ) : (
            <Skeleton />
          )
        ) : empty ? (
          type !== 'all' ? (
            <Empty title={t.list.noType[type]} text={t.list.noTypeText} />
          ) : vaultId ? (
            <Empty title={t.list.emptyVault.title} text={t.list.emptyVault.text} />
          ) : (
            <Empty title={t.list.nothing.title} text={t.list.nothing.text} />
          )
        ) : (
          <View>
            {favorites.length ? (
              <>
                <GroupTitle>{t.list.favorites}</GroupTitle>
                <ItemRows items={favorites} selection={selection} />
              </>
            ) : null}
            {favorites.length && others.length ? <GroupTitle>{t.list.others}</GroupTitle> : null}
            <ItemRows items={others} selection={selection} />
          </View>
        )}
      </ScrollView>
    </VaultFrame>
  );
}

const styles = StyleSheet.create({ content: { paddingHorizontal: 8, paddingBottom: 16 } });

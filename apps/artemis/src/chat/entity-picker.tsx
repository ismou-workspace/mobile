import {
  entityKey,
  entityTarget,
  useEntities,
  useEntityProviders,
  useEntityTypes,
} from '@ismou-workspace/app-client';
import type { OfferedType, PickedEntity } from '@ismou-workspace/artemis-contracts/client';
import { type Entity, entityTitleOf, entityTypeMessages } from '@ismou-workspace/contracts';
import { AppLogo, Button, Text, TextInput, useColors } from '@ismou-workspace/mobile-ui';
import { useLocale, useSharedMessages } from '@ismou-workspace/translations/react';
import { CheckSquareIcon, MagnifyingGlassIcon, SquareIcon, XIcon } from 'phosphor-react-native';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDebounce } from 'use-debounce';
import { z } from 'zod';

/** How long the search waits for the typing to pause. */
const SEARCH_DEBOUNCE_MS = 250;
/** The most rows listed: a search narrows them. */
const MAX_RESULTS = 50;

const DataSchema = z.unknown();

/**
 * The types the `+` sheet offers: those with a provider the person consented to (it keeps their
 * own), in the apps' order. None while they load, or when the core can't tell.
 */
export function useOfferedTypes(enabled: boolean): readonly OfferedType[] {
  const locale = useLocale();
  const providers = useEntityProviders();
  const types = useEntityTypes();
  if (!enabled || !providers || !types) return [];
  const offered = new Map<string, OfferedType>();
  for (const { type: typeId, provider } of providers) {
    const type = types.get(typeId);
    if (!type || !provider.consented || offered.has(typeId)) continue;
    const messages = entityTypeMessages(type, locale);
    offered.set(typeId, {
      id: typeId,
      name: messages.name,
      plural: messages.plural.toLocaleLowerCase(locale),
      provider: { name: provider.name, iconUrl: provider.iconUrl },
    });
  }
  return [...offered.values()];
}

export interface EntityPickerProps {
  /** The type picked from; none: closed. */
  type: OfferedType | undefined;
  /** E.g. "Add events". */
  title: string;
  /** At most this many. */
  max: number;
  onPick: (entities: PickedEntity[], type: OfferedType) => void;
  onClose: () => void;
}

/**
 * Picks entities of one type the account reaches, from every provider: a search through the
 * core's relay, rows with their title and provider, several at once. Full screen.
 */
export function EntityPicker({ type, ...props }: EntityPickerProps) {
  return (
    <Modal
      visible={type !== undefined}
      animationType="slide"
      onRequestClose={props.onClose}
      statusBarTranslucent
    >
      {/* Mounted while open: the search and the picks start blank every time. */}
      {type ? <PickerBody type={type} {...props} /> : null}
    </Modal>
  );
}

function PickerBody({
  type,
  title,
  max,
  onPick,
  onClose,
}: EntityPickerProps & { type: OfferedType }) {
  const colors = useColors();
  const shared = useSharedMessages();
  const t = shared.platform.entityPicker;
  const definition = useEntityTypes()?.get(type.id);
  const [search, setSearch] = useState('');
  const [query] = useDebounce(search.trim(), SEARCH_DEBOUNCE_MS);
  const [picked, setPicked] = useState<ReadonlyMap<string, PickedEntity>>(new Map());

  const list = useEntities(type.id, DataSchema, query ? { params: { search: query } } : {}, {
    keepPrevious: true,
  });
  const providers = new Map(list.data?.providers.map((provider) => [provider.id, provider]));
  const several = providers.size > 1;
  const entities = list.data?.entities.slice(0, MAX_RESULTS) ?? [];
  const unavailable = list.data?.providers.filter((provider) => !provider.available) ?? [];
  const titleOf = (entity: Entity) =>
    (definition && entityTitleOf(definition, entity.data)) || t.untitled;

  const toggle = (entity: Entity) => {
    const key = entityKey(entity);
    const next = new Map(picked);
    if (next.has(key)) next.delete(key);
    else if (next.size < max) {
      next.set(key, {
        ...entityTarget(entity),
        title: titleOf(entity),
        provider: {
          id: entity.providerId,
          name: providers.get(entity.providerId)?.name ?? entity.providerId,
        },
      });
    }
    setPicked(next);
  };

  const notice = list.isError
    ? t.failed
    : unavailable.length > 0
      ? t.unavailable(unavailable.map((provider) => provider.name).join(', '), unavailable.length)
      : undefined;

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={shared.common.close}
          hitSlop={8}
          style={styles.close}
        >
          <XIcon size={24} color={colors.text} />
        </Pressable>
        <Text numberOfLines={1} style={styles.title}>
          {title}
        </Text>
      </View>
      <View
        style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        <MagnifyingGlassIcon size={18} color={colors.muted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={t.search}
          accessibilityLabel={t.search}
          autoFocus
          returnKeyType="search"
          style={styles.searchInput}
        />
        {list.isFetching ? <ActivityIndicator size="small" color={colors.muted} /> : null}
      </View>
      {notice ? <Text style={[styles.notice, { color: colors.muted }]}>{notice}</Text> : null}
      <FlatList
        data={list.isError ? [] : entities}
        keyExtractor={entityKey}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          list.isPending ? (
            <ActivityIndicator style={styles.loading} color={colors.accent} />
          ) : (
            <Text style={[styles.empty, { color: colors.muted }]}>
              {query ? t.noResults : t.empty}
            </Text>
          )
        }
        renderItem={({ item: entity }) => {
          const selected = picked.has(entityKey(entity));
          const provider = providers.get(entity.providerId);
          const Check = selected ? CheckSquareIcon : SquareIcon;
          return (
            <Pressable
              onPress={() => toggle(entity)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: selected }}
              android_ripple={{ color: colors.border }}
              style={styles.row}
            >
              <Check
                size={22}
                color={selected ? colors.accent : colors.muted}
                weight={selected ? 'fill' : 'regular'}
              />
              <AppLogo
                uri={provider?.iconUrl ?? type.provider.iconUrl}
                name={provider?.name ?? type.provider.name}
              />
              <View style={styles.rowTexts}>
                <Text numberOfLines={2} style={styles.rowTitle}>
                  {titleOf(entity)}
                </Text>
                {several && provider ? (
                  <Text numberOfLines={1} style={[styles.rowDetail, { color: colors.muted }]}>
                    {provider.name}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          );
        }}
      />
      <View style={styles.footer}>
        <Button
          label={picked.size > 0 ? t.addCount(picked.size) : t.add}
          disabled={picked.size === 0}
          onPress={() => {
            onPick([...picked.values()], type);
            onClose();
          }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 56, paddingHorizontal: 12 },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 22, fontWeight: '500' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    paddingHorizontal: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
  },
  searchInput: { flex: 1, fontSize: 16, paddingVertical: 10 },
  notice: { fontSize: 13, paddingHorizontal: 24, paddingTop: 8 },
  list: { paddingVertical: 8 },
  loading: { marginTop: 32 },
  empty: { fontSize: 14, textAlign: 'center', marginTop: 32, paddingHorizontal: 24 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  rowTexts: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 15 },
  rowDetail: { fontSize: 12 },
  footer: { padding: 16 },
});

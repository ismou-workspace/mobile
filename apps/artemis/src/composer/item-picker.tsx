import { entityKey, entityTarget, useEntities, useEntityTypes } from '@ismou-workspace/app-client';
import { MAX_MESSAGE_ENTITIES } from '@ismou-workspace/artemis-contracts';
import type { OfferedType, PickedEntity } from '@ismou-workspace/artemis-contracts/client';
import { type Entity, entityTitleOf } from '@ismou-workspace/contracts';
import {
  Button,
  Check,
  Empty,
  Field,
  Notice,
  Row,
  Sheet,
  Skeleton,
  useToast,
} from '@ismou-workspace/mobile-ui';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useDebounce } from 'use-debounce';
import { z } from 'zod';
import { useMessages } from '@/translations';
import type { AttachableType } from './attachable';

const SEARCH_DEBOUNCE_MS = 250;
/** The most rows listed: a search narrows them. */
const MAX_ROWS = 50;
const Data = z.unknown();

export interface ItemPickerProps {
  /** The type picked from; none: closed. */
  type: AttachableType | undefined;
  /** How many more the message takes. */
  max: number;
  onPick: (entities: PickedEntity[], type: OfferedType) => void;
  onClose: () => void;
}

/** Picks things of one type, from every app giving it: a search, round checks, several at once. */
export function ItemPicker({ type, ...props }: ItemPickerProps) {
  // Mounted while open: the search and the picks start blank every time.
  return type ? <Picker key={type.id} type={type} {...props} /> : null;
}

function Picker({ type, max, onPick, onClose }: ItemPickerProps & { type: AttachableType }) {
  const t = useMessages().composer;
  const toast = useToast();
  const definition = useEntityTypes()?.get(type.id);
  const [search, setSearch] = useState('');
  const [query] = useDebounce(search.trim(), SEARCH_DEBOUNCE_MS);
  const [picked, setPicked] = useState<ReadonlyMap<string, PickedEntity>>(new Map());
  const list = useEntities(type.id, Data, query ? { params: { search: query } } : {}, {
    keepPrevious: true,
  });
  const providers = new Map(list.data?.providers.map((provider) => [provider.id, provider]));
  const entities = list.data?.entities.slice(0, MAX_ROWS) ?? [];
  const down = list.data?.providers.filter((provider) => !provider.available) ?? [];
  const titleOf = (entity: Entity) =>
    (definition && entityTitleOf(definition, entity.data)) || t.untitled;

  const toggle = (entity: Entity) => {
    const key = entityKey(entity);
    const next = new Map(picked);
    if (next.has(key)) next.delete(key);
    else if (next.size >= max) {
      toast({ message: t.pickMax });
      return;
    } else {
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

  return (
    <Sheet
      visible
      onClose={onClose}
      title={type.plural}
      height={0.92}
      head={<Field label={t.search} value={search} onChangeText={setSearch} />}
      foot={
        <View style={styles.buttons}>
          <Button
            label={t.cancel}
            size="tall"
            variant="mist"
            onPress={onClose}
            style={styles.one}
          />
          <Button
            label={t.addN(picked.size)}
            size="tall"
            disabled={picked.size === 0 || max > MAX_MESSAGE_ENTITIES}
            style={styles.one}
            onPress={() => {
              onPick([...picked.values()], {
                id: type.id,
                name: type.name,
                plural: type.plural,
                provider: { name: type.appName, iconUrl: type.iconUrl ?? '' },
              });
              onClose();
            }}
          />
        </View>
      }
    >
      {down.map((provider) => (
        <Notice key={provider.id} title={t.appDown(provider.name)} text={t.appDownText} />
      ))}
      {list.isPending ? <Skeleton rows={4} /> : null}
      {list.isError ? (
        <Notice
          title={t.appDown(type.appName)}
          text={t.appDownText}
          action={{ label: t.tryAgain, onPress: () => void list.refetch() }}
        />
      ) : null}
      {list.data && entities.length === 0 ? (
        <Empty title={query ? t.noResults : t.nothing} />
      ) : null}
      {entities.map((entity) => {
        const key = entityKey(entity);
        return (
          <Row
            key={key}
            title={titleOf(entity)}
            detail={providers.size > 1 ? providers.get(entity.providerId)?.name : undefined}
            checked={picked.has(key)}
            end={
              <Check
                checked={picked.has(key)}
                label={titleOf(entity)}
                onChange={() => toggle(entity)}
              />
            }
            onPress={() => toggle(entity)}
          />
        );
      })}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', gap: 8 },
  one: { flex: 1 },
});

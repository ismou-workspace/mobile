import { useLocalSearchParams } from 'expo-router';
import { ITEM_KINDS, type ItemKind } from '../../src/domain/items';
import { ItemFormScreen } from '../../src/screens/item-form';

/** The form of an item: `?kind=` for a new one, `?id=` to edit it, `?forPick=1` from a picker. */
export default function ItemFormRoute() {
  const params = useLocalSearchParams<{ kind?: string; id?: string; forPick?: string }>();
  const kind = ITEM_KINDS.find((candidate): candidate is ItemKind => candidate === params.kind);
  return (
    <ItemFormScreen
      kind={kind}
      id={typeof params.id === 'string' ? params.id : undefined}
      forPick={params.forPick === '1'}
    />
  );
}

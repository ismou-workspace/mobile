import { IconButton, ItemMark, Row } from '@ismou-workspace/mobile-ui';
import {
  type DecryptedItem,
  itemSubtitle,
  siteIconHostOf,
} from '@ismou-workspace/pass-contracts/items';
import { useRouter } from 'expo-router';
import { CopyIcon } from 'phosphor-react-native';
import { quickCopy } from '../domain/quick-copy';
import { useMessages } from '../translations';
import { useActions } from '../vault/use-actions';
import { useSiteIcons } from '../vault/use-site-icons';
import { useGate } from '../vault/vault-gate';
import type { Selection } from './use-selection';

/** The rows of a list of items. A tap opens one, a long press picks it, a swipe moves it to the trash. */
export function ItemRows({
  items,
  selection,
  detail,
  trash = false,
}: {
  items: readonly DecryptedItem[];
  selection?: Selection;
  /** Instead of the item's subtitle. */
  detail?: (item: DecryptedItem) => string;
  /** The trash's rows: nothing to copy, nothing to swipe. */
  trash?: boolean;
}) {
  const t = useMessages().list;
  const router = useRouter();
  const actions = useActions();
  const { browsing, requestUnlock } = useGate();
  const hosts = items.flatMap((item) => siteIconHostOf(item.content) ?? []);
  const icons = useSiteIcons(hosts);
  const picking = selection?.active === true;

  const copyLabel = { password: t.copyPassword, number: t.copyNumber, email: t.copyEmail };

  return items.map((item) => {
    const title = item.content.title || t.untitled;
    const copy = browsing || trash ? undefined : quickCopy(item.content);
    const icon = icons[siteIconHostOf(item.content) ?? ''];
    const open = () => {
      if (browsing) requestUnlock();
      else router.push({ pathname: '/item/[id]', params: { id: item.id } });
    };
    return (
      <Row
        key={item.id}
        media={<ItemMark title={title} picture={icon ? { uri: icon } : undefined} />}
        title={title}
        detail={detail?.(item) ?? (itemSubtitle(item.content) || undefined)}
        selected={picking ? selection.ids.has(item.id) : undefined}
        onPress={picking ? () => selection.toggle(item.id) : open}
        onLongPress={selection && !browsing ? () => selection.toggle(item.id) : undefined}
        onTrash={browsing || trash ? undefined : () => void actions.trash([item])}
        trashLabel={t.trash}
        end={
          copy && !picking ? (
            <IconButton
              icon={CopyIcon}
              label={copyLabel[copy.kind](title)}
              onPress={() => {
                void actions.copy(copy.value);
                actions.markUsed(item.id);
              }}
            />
          ) : undefined
        }
      />
    );
  });
}

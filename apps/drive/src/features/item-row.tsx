import type { DriveItem } from '@ismou-workspace/mobile-drive-provider';
import {
  Badge,
  DotsThreeVertical,
  FileTypeIcon,
  formatRelative,
  IconButton,
  Inline,
  locale,
  Row,
  Text,
} from '@ismou-workspace/mobile-ui';
import { texts } from './texts';

const UNITS = locale === 'fr' ? ['o', 'Ko', 'Mo', 'Go', 'To'] : ['B', 'KB', 'MB', 'GB', 'TB'];

export function formatSize(bytes: number): string {
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit++;
  }
  const digits = unit === 0 || value >= 10 ? 0 : 1;
  return `${value.toLocaleString(locale, { maximumFractionDigits: digits })} ${UNITS[unit]}`;
}

/** An item's details: its size (a file) and when it last changed, joined by a dot. */
export function detailsOf(item: DriveItem): string {
  return [
    item.size !== null && item.kind === 'file' ? formatSize(item.size) : null,
    item.updatedAt !== null ? formatRelative(item.updatedAt) : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

/** The icon of a file or a folder. */
export function ItemIcon({ item, size = 40 }: { item: DriveItem; size?: number }) {
  return (
    <FileTypeIcon
      folder={item.kind === 'folder'}
      contentType={item.contentType}
      name={item.name}
      size={size}
    />
  );
}

/** A file or a folder of a list: its icon, name and details, its menu. */
export function ItemRow({
  item,
  onPress,
  onMore,
}: {
  item: DriveItem;
  onPress: () => void;
  onMore: () => void;
}) {
  const details = detailsOf(item);
  return (
    <Row
      media={<ItemIcon item={item} />}
      title={item.name}
      description={
        item.shared ? (
          <Inline gap="sm">
            <Badge label={texts.sharedBadge} tone="primary" />
            {details ? (
              <Text variant="small" tone="muted" numberOfLines={1}>
                {details}
              </Text>
            ) : null}
          </Inline>
        ) : (
          details
        )
      }
      trailing={
        <IconButton
          icon={DotsThreeVertical}
          label={texts.more}
          tone="muted"
          size="sm"
          onPress={onMore}
        />
      }
      onPress={onPress}
      onLongPress={onMore}
    />
  );
}

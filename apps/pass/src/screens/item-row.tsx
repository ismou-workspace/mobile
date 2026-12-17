import { LetterMark, ListRow } from '@ismou-workspace/mobile-ui';
import { memo } from 'react';

/**
 * One row of the items list: its icon (the site's, else the first letter), title and subtitle. Memoized:
 * with hundreds of items, a keystroke or an icon arriving redraws only the rows whose own props changed.
 */
export const ItemRow = memo(function ItemRow({
  id,
  title,
  subtitle,
  iconUri,
  onPress,
}: {
  id: string;
  title: string;
  subtitle: string;
  iconUri: string | undefined;
  onPress: (id: string) => void;
}) {
  return (
    <ListRow
      title={title}
      description={subtitle}
      leading={
        <LetterMark title={title} size={40} picture={iconUri ? { uri: iconUri } : undefined} />
      }
      chevron
      onPress={() => onPress(id)}
    />
  );
});

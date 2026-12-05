import type { DriveItem } from '@ismou-workspace/mobile-drive-provider';
import { formatDateTime, locale, space, usePalette } from '@ismou-workspace/mobile-ui';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { texts } from './texts';

/** A glyph for the item's kind, until thumbnails. */
function glyphOf(item: DriveItem): string {
  if (item.kind === 'folder') return '📁';
  const type = item.contentType ?? '';
  if (type.startsWith('image/')) return '🖼️';
  if (type.startsWith('video/')) return '🎞️';
  if (type.startsWith('audio/')) return '🎵';
  if (type === 'application/pdf') return '📕';
  if (type.includes('spreadsheet') || type.includes('excel') || type === 'text/csv') return '📊';
  if (type.includes('presentation') || type.includes('powerpoint')) return '📽️';
  return '📄';
}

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

export function ItemRow({
  item,
  onPress,
  onLongPress,
}: {
  item: DriveItem;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const palette = usePalette();
  const details = [
    item.shared ? texts.shared : null,
    item.size !== null && item.kind === 'file' ? formatSize(item.size) : null,
    item.updatedAt !== null ? formatDateTime(item.updatedAt) : null,
  ].filter(Boolean);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: palette.surface }]}
    >
      <Text style={styles.glyph}>{glyphOf(item)}</Text>
      <View style={styles.text}>
        <Text numberOfLines={1} style={[styles.name, { color: palette.text }]}>
          {item.name}
        </Text>
        <Text numberOfLines={1} style={[styles.details, { color: palette.muted }]}>
          {details.join(' · ')}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="…"
        hitSlop={12}
        onPress={onLongPress}
        style={styles.more}
      >
        <Text style={[styles.moreText, { color: palette.muted }]}>⋮</Text>
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
  },
  glyph: { fontSize: 26, width: 36, textAlign: 'center' },
  text: { flex: 1, gap: 2 },
  name: { fontSize: 16 },
  details: { fontSize: 13 },
  more: { padding: space.xs },
  moreText: { fontSize: 20 },
});

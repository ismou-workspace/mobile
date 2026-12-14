import { CaretRightIcon } from 'phosphor-react-native';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { Icon } from './action-sheet';
import { Text } from './text';
import { useColors } from './theme';

/**
 * A card-like row of a list (a setting, a memory file, a skill): its title and description, an
 * icon on its left (or `leading`, a mark of the row's own), what it holds on its right (a switch, a
 * button), a caret when it opens a page.
 */
export function ListRow({
  title,
  description,
  icon: RowIcon,
  iconColor,
  leading,
  onPress,
  onLongPress,
  trailing,
  chevron = false,
  destructive = false,
}: {
  title: string;
  description?: string;
  icon?: Icon;
  iconColor?: string;
  /** Drawn on the left in place of the icon: a letter mark, a picture. */
  leading?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  trailing?: ReactNode;
  chevron?: boolean;
  destructive?: boolean;
}) {
  const colors = useColors();
  const tone = destructive ? colors.danger : colors.text;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={!onPress && !onLongPress}
      accessibilityRole={onPress ? 'button' : undefined}
      android_ripple={{ color: colors.border }}
      style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}
    >
      {leading ?? (RowIcon ? <RowIcon size={20} color={iconColor ?? tone} /> : null)}
      <View style={styles.texts}>
        <Text style={[styles.title, { color: tone }]} numberOfLines={2}>
          {title}
        </Text>
        {description ? (
          <Text style={[styles.description, { color: colors.muted }]} numberOfLines={3}>
            {description}
          </Text>
        ) : null}
      </View>
      {trailing}
      {chevron ? <CaretRightIcon size={18} color={colors.muted} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    padding: 16,
    overflow: 'hidden',
  },
  texts: { flex: 1, gap: 2 },
  title: { fontSize: 16 },
  description: { fontSize: 13 },
});

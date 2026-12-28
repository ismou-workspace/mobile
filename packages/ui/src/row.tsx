import { CaretRightIcon, CheckIcon, TrashIcon } from 'phosphor-react-native';
import { type ReactNode, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import { Text } from './text';
import { colors, radii, tint } from './tokens';

export interface RowProps {
  /** A picture or an icon, 44 wide. */
  media?: ReactNode;
  title: string;
  detail?: string;
  end?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  chevron?: boolean;
  disabled?: boolean;
  /** The title's colour: an action that warns. */
  color?: string;
  /** The row is a switch or a choice, ticked or not. */
  checked?: boolean;
  /** Being picked: `true` or `false` while a selection is on. */
  selected?: boolean;
  /** What TalkBack says instead of the title and detail. */
  label?: string;
  /** Swiped left, it offers the trash. */
  onTrash?: () => void;
  trashLabel?: string;
}

/** A line of a list: 56 high at least, growing with the text. */
export function Row({
  media,
  title,
  detail,
  end,
  onPress,
  onLongPress,
  chevron = false,
  disabled = false,
  color,
  checked,
  selected,
  label,
  onTrash,
  trashLabel,
}: RowProps) {
  const swipe = useRef<SwipeableMethods>(null);
  const picking = selected !== undefined;
  const row = (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled || (!onPress && !onLongPress)}
      accessible={onPress !== undefined || onLongPress !== undefined}
      accessibilityRole={picking || checked !== undefined ? 'checkbox' : 'button'}
      accessibilityLabel={label ?? (detail ? `${title}, ${detail}` : title)}
      accessibilityState={{ disabled, checked: picking ? selected : checked }}
      accessibilityActions={onTrash ? [{ name: 'trash', label: trashLabel }] : undefined}
      onAccessibilityAction={onTrash}
      android_ripple={{ color: colors.mistDeep }}
      style={[styles.row, selected && styles.selected, disabled && styles.disabled]}
    >
      {picking && selected ? (
        <View style={styles.tick}>
          <CheckIcon size={20} weight="bold" color={colors.white} />
        </View>
      ) : media ? (
        <View style={styles.media}>{media}</View>
      ) : null}
      <View style={styles.texts}>
        <Text style={color ? { color } : null}>{title}</Text>
        {detail ? <Text variant="small">{detail}</Text> : null}
      </View>
      {end}
      {chevron ? <CaretRightIcon size={16} color={colors.grey} style={styles.chevron} /> : null}
    </Pressable>
  );
  if (!onTrash || picking) return row;
  return (
    <ReanimatedSwipeable
      ref={swipe}
      friction={1.5}
      rightThreshold={64}
      overshootRight={false}
      renderRightActions={() => (
        <View style={styles.trash}>
          <TrashIcon size={24} color={tint('coral').ink} />
        </View>
      )}
      onSwipeableOpen={() => {
        swipe.current?.close();
        onTrash();
      }}
    >
      {row}
    </ReanimatedSwipeable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: radii.inner,
    backgroundColor: colors.white,
    overflow: 'hidden',
  },
  selected: { backgroundColor: colors.mist },
  disabled: { opacity: 0.45 },
  media: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  tick: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1 },
  chevron: { marginRight: 8 },
  trash: {
    width: 80,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.inner,
    backgroundColor: tint('coral').soft,
  },
});

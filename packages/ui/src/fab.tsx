import type { Icon } from 'phosphor-react-native';
import { PlusIcon } from 'phosphor-react-native';
import { Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from './theme';

/**
 * The floating button of a screen's main action (a new item): bottom right, over the content. Put it
 * in the screen's own container (it positions itself in it), and hide it while the keyboard is open.
 */
export function Fab({
  label,
  onPress,
  icon: IconComponent = PlusIcon,
}: {
  /** The button's accessibility label: what it does. */
  label: string;
  onPress: () => void;
  icon?: Icon;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.fab,
        {
          backgroundColor: colors.accent,
          right: 16 + insets.right,
          bottom: 16,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <IconComponent size={26} weight="bold" color={colors.accentText} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
});

import { Pressable, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Icon } from '../icons';
import { radius, space, useTheme } from '../theme/theme';
import { Text } from './text';

/**
 * The screen's main action, floating in the end corner of its panel, above the navigation bar: in
 * the app's primary, round, with its label beside the icon when it has one.
 */
export function Fab({
  icon: IconComponent,
  label,
  onPress,
  extended = false,
}: {
  icon: Icon;
  label: string;
  onPress: () => void;
  /** Shows the label beside the icon (else it is only read aloud). */
  extended?: boolean;
}) {
  const { primary } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.fab,
        extended && styles.extended,
        {
          bottom: insets.bottom + space.md,
          backgroundColor: pressed ? primary.dark : primary.solid,
          shadowColor: primary.deep,
        },
      ]}
    >
      <IconComponent size={24} color={primary.onSolid} weight="bold" />
      {extended ? (
        <Text variant="label" tone="onPrimary">
          {label}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: space.md,
    minWidth: 56,
    height: 56,
    borderRadius: radius.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    elevation: 4,
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  extended: { paddingLeft: 20, paddingRight: 24 },
});

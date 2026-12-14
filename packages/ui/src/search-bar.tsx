import { MagnifyingGlassIcon, XIcon } from 'phosphor-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { TextInput } from './text';
import { useColors } from './theme';

/**
 * A search field: a rounded box with a magnifier, the text, and a button clearing it (shown while
 * there is text).
 */
export function SearchBar({
  value,
  onChangeText,
  placeholder,
  clearLabel,
  autoFocus = false,
}: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  /** The clear button's accessibility label. */
  clearLabel: string;
  autoFocus?: boolean;
}) {
  const colors = useColors();
  return (
    <View style={[styles.bar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <MagnifyingGlassIcon size={18} color={colors.muted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        accessibilityLabel={placeholder}
        autoFocus={autoFocus}
        autoCorrect={false}
        returnKeyType="search"
        style={styles.input}
      />
      {value.length > 0 ? (
        <Pressable
          onPress={() => onChangeText('')}
          accessibilityRole="button"
          accessibilityLabel={clearLabel}
          hitSlop={12}
        >
          <XIcon size={18} color={colors.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
  },
  input: { flex: 1, paddingVertical: 10, fontSize: 16 },
});

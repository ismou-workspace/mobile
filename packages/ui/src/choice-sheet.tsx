import { Pressable, StyleSheet, View } from 'react-native';
import { ActionSheet } from './action-sheet';
import { Text } from './text';
import { useColors } from './theme';

export interface ChoiceOption {
  label: string;
  description?: string;
  /** `primary` takes the app's colour; `secondary` (the default) is outlined. */
  tone?: 'primary' | 'secondary';
  onPress: () => void;
}

/**
 * A bottom sheet asking one question, with two or three answers as buttons, each with its
 * description: "Just this time", "Always", "Cancel". Tapping outside, or back, closes it.
 */
export function ChoiceSheet({
  visible,
  title,
  message,
  options,
  onClose,
}: {
  visible: boolean;
  title: string;
  message?: string;
  options: readonly ChoiceOption[];
  onClose: () => void;
}) {
  const colors = useColors();
  return (
    <ActionSheet visible={visible} onClose={onClose}>
      <View style={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {message ? <Text style={[styles.message, { color: colors.muted }]}>{message}</Text> : null}
        {options.map((option) => {
          const primary = option.tone === 'primary';
          const ink = primary ? colors.accentText : colors.text;
          return (
            <Pressable
              key={option.label}
              onPress={option.onPress}
              accessibilityRole="button"
              android_ripple={{ color: colors.border }}
              style={[
                styles.option,
                primary
                  ? { backgroundColor: colors.accent }
                  : { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.optionLabel, { color: ink }]}>{option.label}</Text>
              {option.description ? (
                <Text style={[styles.optionDescription, { color: primary ? ink : colors.muted }]}>
                  {option.description}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </ActionSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12, paddingHorizontal: 24 },
  title: { fontSize: 20, fontWeight: '600' },
  message: { fontSize: 15 },
  option: {
    gap: 2,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 16,
    overflow: 'hidden',
  },
  optionLabel: { fontSize: 16, fontWeight: '600' },
  optionDescription: { fontSize: 13 },
});

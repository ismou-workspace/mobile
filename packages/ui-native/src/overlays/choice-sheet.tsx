import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../components/text';
import { Check } from '../icons';
import { radius, space, useTheme } from '../theme/theme';
import { Sheet, SheetTitle } from './sheet';

export type Choice<Value extends string> = {
  value: Value;
  label: string;
  /** What choosing it means, under its label. */
  description?: string;
};

export type ChoiceSheetProps<Value extends string> = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  choices: readonly Choice<Value>[];
  /** The one chosen: checked. */
  value: Value | undefined;
  /** A choice made: the sheet closes. */
  onChange: (value: Value) => void;
};

/** One choice among a few (an effort, a mode), each with what it means; the chosen one checked. */
export function ChoiceSheet<Value extends string>({
  open,
  onClose,
  title,
  description,
  choices,
  value,
  onChange,
}: ChoiceSheetProps<Value>) {
  return (
    <Sheet open={open} onClose={onClose}>
      <SheetTitle title={title} description={description} />
      <ChoiceList
        choices={choices}
        value={value}
        onChange={(chosen) => {
          onClose();
          onChange(chosen);
        }}
      />
    </Sheet>
  );
}

/** The choices of a `ChoiceSheet`, in a list of their own: in a form, on a settings screen. */
export function ChoiceList<Value extends string>({
  choices,
  value,
  onChange,
}: {
  choices: readonly Choice<Value>[];
  value: Value | undefined;
  onChange: (value: Value) => void;
}) {
  const { ink, primary } = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={styles.list}>
      {choices.map((choice) => {
        const chosen = choice.value === value;
        return (
          <Pressable
            key={choice.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: chosen }}
            onPress={() => onChange(choice.value)}
            style={({ pressed }) => [
              styles.choice,
              chosen
                ? { backgroundColor: primary.soft }
                : pressed && { backgroundColor: ink.accent },
            ]}
          >
            <View style={styles.text}>
              <Text variant="label" color={chosen ? primary.foreground : undefined}>
                {choice.label}
              </Text>
              {choice.description ? (
                <Text variant="small" tone="muted">
                  {choice.description}
                </Text>
              ) : null}
            </View>
            {chosen ? <Check size={20} color={primary.solid} weight="bold" /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 2, paddingTop: space.sm },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 56,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
  },
  text: { flex: 1, gap: 2 },
});

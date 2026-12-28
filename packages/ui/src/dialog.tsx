import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, type ButtonVariant } from './button';
import { Sheet } from './sheet';
import { Text } from './text';

export interface DialogAction {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  busy?: boolean;
  disabled?: boolean;
}

/**
 * One decision: the title is the question, the buttons are verbs, side by side. What can be
 * undone opens none.
 */
export function Dialog({
  visible,
  onClose,
  title,
  text,
  actions,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  text?: string;
  actions: readonly DialogAction[];
  children?: ReactNode;
}) {
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={title}
      floating
      foot={actions.map((action) => (
        <View key={action.label} style={styles.action}>
          <Button size="tall" wide {...action} />
        </View>
      ))}
    >
      <View style={styles.body}>
        {text ? <Text>{text}</Text> : null}
        {children}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  action: { flex: 1 },
  body: { paddingHorizontal: 8, gap: 16 },
});

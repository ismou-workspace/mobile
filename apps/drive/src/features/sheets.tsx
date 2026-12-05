import { Button, Field, radius, Stack, space, Title, usePalette } from '@ismou-workspace/mobile-ui';
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { texts } from './texts';

/** A bottom sheet over the screen; tapping outside closes it. */
function Sheet({
  visible,
  onClose,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const palette = usePalette();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={texts.cancel} />
      <View style={[styles.sheet, { backgroundColor: palette.background }]}>{children}</View>
    </Modal>
  );
}

export type SheetAction = { label: string; onPress: () => void; destructive?: boolean };

/** A list of actions, under a title. */
export function ActionSheet({
  title,
  actions,
  onClose,
}: {
  title: string | null;
  actions: SheetAction[];
  onClose: () => void;
}) {
  const palette = usePalette();
  return (
    <Sheet visible={title !== null} onClose={onClose}>
      <Text numberOfLines={1} style={[styles.sheetTitle, { color: palette.muted }]}>
        {title}
      </Text>
      {actions.map((action) => (
        <Pressable
          key={action.label}
          accessibilityRole="button"
          onPress={() => {
            onClose();
            action.onPress();
          }}
          style={({ pressed }) => [styles.action, pressed && { backgroundColor: palette.surface }]}
        >
          <Text
            style={[
              styles.actionText,
              { color: action.destructive ? palette.danger : palette.text },
            ]}
          >
            {action.label}
          </Text>
        </Pressable>
      ))}
    </Sheet>
  );
}

/** Asks a name: of a new folder, or a new one for an item. */
export function NameSheet({
  title,
  label,
  initial,
  submit,
  onSubmit,
  onClose,
}: {
  title: string | null;
  label: string;
  initial: string;
  submit: string;
  onSubmit: (name: string) => Promise<unknown>;
  onClose: () => void;
}) {
  const [name, setName] = useState(initial);
  const [busy, setBusy] = useState(false);
  useEffect(() => setName(initial), [initial]);

  const save = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setBusy(true);
    onSubmit(trimmed)
      .then(onClose)
      .finally(() => setBusy(false));
  };

  return (
    <Sheet visible={title !== null} onClose={onClose}>
      <Stack gap={space.lg}>
        <Title>{title}</Title>
        <Field
          accessibilityLabel={label}
          placeholder={label}
          autoFocus
          selectTextOnFocus
          value={name}
          onChangeText={setName}
          onSubmitEditing={save}
          returnKeyType="done"
        />
        <Button title={submit} disabled={!name.trim()} busy={busy} onPress={save} />
      </Stack>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    borderTopLeftRadius: radius * 2,
    borderTopRightRadius: radius * 2,
    padding: space.xl,
    paddingBottom: space.xxl,
    gap: space.xs,
  },
  sheetTitle: { fontSize: 14, marginBottom: space.sm },
  action: { paddingVertical: space.md, borderRadius: radius, paddingHorizontal: space.sm },
  actionText: { fontSize: 17 },
});

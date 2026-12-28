import type { ArtemisUIMessage } from '@ismou-workspace/artemis-contracts';
import { textOf } from '@ismou-workspace/artemis-contracts/client';
import {
  Button,
  Menu,
  type MenuItem,
  Sheet,
  Text,
  TextArea,
  useToast,
} from '@ismou-workspace/mobile-ui';
import { setStringAsync } from 'expo-clipboard';
import {
  ArrowClockwiseIcon,
  CopyIcon,
  ListChecksIcon,
  PencilSimpleIcon,
} from 'phosphor-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMessages } from '@/translations';

export interface Pressed {
  message: ArtemisUIMessage;
  /** The bubble pressed, of an answer that has several. */
  bubble?: string | undefined;
}

/** What a long press offers on a message: copy, edit, write again, the steps. */
export function MessageSheet({
  pressed,
  busy,
  onClose,
  onEdit,
  onRetry,
  onSteps,
}: {
  pressed: Pressed | null;
  busy: boolean;
  onClose: () => void;
  onEdit: (message: ArtemisUIMessage) => void;
  onRetry: (message: ArtemisUIMessage) => void;
  onSteps: (message: ArtemisUIMessage) => void;
}) {
  const t = useMessages().message;
  const toast = useToast();
  const copy = (text: string, said: string) => {
    void setStringAsync(text).then(() => toast({ message: said }));
  };
  const items = (): MenuItem[] => {
    if (!pressed) return [];
    const { message, bubble } = pressed;
    const whole = textOf(message.parts);
    const one = bubble ?? whole;
    const first: MenuItem = { label: t.copy, icon: CopyIcon, onPress: () => copy(one, t.copied) };
    if (message.role === 'user') {
      return [
        first,
        {
          label: t.edit,
          detail: busy ? t.editLater : undefined,
          icon: PencilSimpleIcon,
          disabled: busy,
          onPress: () => onEdit(message),
        },
      ];
    }
    return [
      first,
      ...(one === whole
        ? []
        : [{ label: t.copyFull, icon: CopyIcon, onPress: () => copy(whole, t.fullCopied) }]),
      {
        label: t.regenerate,
        icon: ArrowClockwiseIcon,
        disabled: busy,
        onPress: () => onRetry(message),
      },
      { label: t.seeSteps, icon: ListChecksIcon, onPress: () => onSteps(message) },
    ];
  };
  return <Menu visible={pressed !== null} onClose={onClose} items={items()} />;
}

/** Writing a message again, as a new version. */
export function EditSheet({
  message,
  followed,
  onClose,
  onSend,
}: {
  message: ArtemisUIMessage;
  /** Messages come after it: they stay in the other version. */
  followed: boolean;
  onClose: () => void;
  onSend: (text: string) => void;
}) {
  const t = useMessages().message;
  const toast = useToast();
  const original = textOf(message.parts);
  const [text, setText] = useState(original);
  const [open, setOpen] = useState(true);
  // The draft survives an accidental close: Undo brings the sheet back.
  const cancel = () => {
    setOpen(false);
    if (text === original) {
      onClose();
      return;
    }
    toast({ message: t.editDiscarded, undo: () => setOpen(true) });
  };
  return (
    <Sheet
      visible={open}
      onClose={cancel}
      title={t.editTitle}
      foot={
        <View style={styles.buttons}>
          <Button label={t.cancel} size="tall" variant="mist" onPress={cancel} style={styles.one} />
          <Button
            label={t.send}
            size="tall"
            disabled={text.trim() === ''}
            style={styles.one}
            onPress={() => {
              onClose();
              if (text.trim() !== original) onSend(text.trim());
            }}
          />
        </View>
      }
    >
      <TextArea label={t.editTitle} value={text} onChangeText={setText} autoFocus />
      {followed ? <Text variant="small">{t.editKeeps}</Text> : null}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', gap: 8 },
  one: { flex: 1 },
});

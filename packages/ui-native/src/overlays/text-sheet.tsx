import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '../components/button';
import { TextArea } from '../components/fields';
import { Input } from '../components/input';
import { space } from '../theme/theme';
import { Sheet, SheetTitle } from './sheet';

export type TextSheetProps = {
  open: boolean;
  title: string;
  description?: string;
  /** What the text is: the field's label and placeholder. */
  label: string;
  initial: string;
  /** The button's label: "Create", "Rename", "Send". */
  submit: string;
  /** Several lines (a message): a text area. */
  multiline?: boolean;
  maxLength?: number;
  /** The text, trimmed; the sheet closes once it resolves. */
  onSubmit: (text: string) => Promise<unknown>;
  onClose: () => void;
};

/** Asks a text: a new folder's name, a conversation's new title, a message written again. */
export function TextSheet({
  open,
  title,
  description,
  label,
  initial,
  submit,
  multiline = false,
  maxLength,
  onSubmit,
  onClose,
}: TextSheetProps) {
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) setText(initial);
  }, [open, initial]);

  const save = () => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setBusy(true);
    onSubmit(trimmed)
      .then(onClose)
      .finally(() => setBusy(false));
  };

  return (
    <Sheet open={open} onClose={onClose}>
      <View style={styles.form}>
        <SheetTitle title={title} description={description} />
        {multiline ? (
          <TextArea
            accessibilityLabel={label}
            placeholder={label}
            autoFocus
            lines={5}
            maxLength={maxLength}
            value={text}
            onChangeText={setText}
          />
        ) : (
          <Input
            accessibilityLabel={label}
            placeholder={label}
            autoFocus
            selectTextOnFocus
            maxLength={maxLength}
            value={text}
            onChangeText={setText}
            onSubmitEditing={save}
            returnKeyType="done"
          />
        )}
        <Button label={submit} disabled={!text.trim()} loading={busy} block onPress={save} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  form: { gap: space.md, paddingHorizontal: space.sm, paddingBottom: space.sm },
});

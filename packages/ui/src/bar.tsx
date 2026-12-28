import { type ComponentRef, type ReactNode, type Ref, useState } from 'react';
import {
  type TextInput as NativeTextInput,
  StyleSheet,
  type TextInputProps,
  View,
} from 'react-native';
import { AppIcon, type AppIconId } from './app-icon';
import { IconButton } from './icon-button';
import { Press } from './pressable';
import { TextInput } from './text';
import { colors, shadows } from './tokens';
import type { Icon } from './types';

/**
 * The bar at the bottom: the app's button, which opens the launcher, the field, and the one ink
 * round action.
 */
export function Bar({
  app,
  appLabel,
  onApp,
  value,
  onChangeText,
  placeholder,
  action,
  extra,
  field,
  ref,
  ...input
}: Omit<TextInputProps, 'value' | 'onChangeText' | 'placeholder'> & {
  app: AppIconId;
  appLabel: string;
  onApp: () => void;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  /** Plus at rest, the arrow once typing. */
  action?: { icon: Icon; label: string; onPress: () => void; disabled?: boolean };
  /** Before the action: attach, dictate. */
  extra?: ReactNode;
  /** In place of the field: dictation at work. */
  field?: ReactNode;
  ref?: Ref<ComponentRef<typeof NativeTextInput>>;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.bar, focused && styles.typing]}>
      <Press onPress={onApp} accessibilityLabel={appLabel} style={styles.app}>
        <AppIcon app={app} size={40} />
      </Press>
      {field ?? (
        <TextInput
          ref={ref}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          accessibilityLabel={placeholder}
          {...input}
          onFocus={(event) => {
            setFocused(true);
            input.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            input.onBlur?.(event);
          }}
          style={styles.input}
        />
      )}
      {extra}
      {action ? <IconButton variant="ink" {...action} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
    margin: 8,
    minHeight: 56,
    padding: 4,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: colors.white,
    backgroundColor: colors.white,
    boxShadow: shadows.float,
  },
  typing: { borderColor: colors.ink },
  app: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, minHeight: 44, maxHeight: 160, paddingHorizontal: 8, paddingVertical: 8 },
});

import { useSharedMessages } from '@ismou-workspace/translations/react';
import { EyeIcon, EyeSlashIcon } from 'phosphor-react-native';
import { type ReactNode, useState } from 'react';
import { Field, type FieldProps } from './field';
import { IconButton } from './icon-button';

/** A secret being typed: hidden, no suggestion, no capitals; its eye shows it. */
export function PasswordField({
  extra,
  ...field
}: Omit<FieldProps, 'trailing' | 'secureTextEntry' | 'multiline'> & {
  /** An action beside the eye: a generator. */
  extra?: ReactNode;
}) {
  const t = useSharedMessages().ui.field;
  const [shown, setShown] = useState(false);
  return (
    <Field
      autoCorrect={false}
      autoCapitalize="none"
      spellCheck={false}
      {...field}
      secureTextEntry={!shown}
      style={[{ fontVariant: ['tabular-nums'] }, field.style]}
      trailing={
        <>
          {extra}
          <IconButton
            icon={shown ? EyeSlashIcon : EyeIcon}
            label={shown ? t.hide : t.show}
            onPress={() => setShown((value) => !value)}
          />
        </>
      }
    />
  );
}

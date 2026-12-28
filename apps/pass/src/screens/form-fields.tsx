import {
  Button,
  Field,
  IconButton,
  PasswordField,
  Row,
  Segments,
  Strength,
  TextArea,
} from '@ismou-workspace/mobile-ui';
import {
  CUSTOM_FIELD_KINDS,
  type CustomField,
  type ItemContent,
  type LoginContent,
  newFieldId,
  passwordStrength,
  type StrengthScore,
} from '@ismou-workspace/pass-contracts/items';
import { MagicWandIcon, XIcon } from 'phosphor-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { FormErrors } from '../domain/form';
import { useMessages } from '../translations';

type Change = (content: ItemContent) => void;

/** The fields every item has under "More": its note and the person's own fields. */
export function OtherFields({
  content,
  onChange,
  errors,
  withNote = true,
}: {
  content: ItemContent;
  onChange: Change;
  errors: FormErrors;
  withNote?: boolean;
}) {
  const t = useMessages();
  const set = (fields: CustomField[]) => onChange({ ...content, fields });
  const patch = (id: string, part: Partial<CustomField>) =>
    set(content.fields.map((field) => (field.id === id ? { ...field, ...part } : field)));
  return (
    <>
      {withNote ? (
        <TextArea
          label={t.fields.note}
          value={content.note}
          maxLength={50_000}
          onChangeText={(note) => onChange({ ...content, note })}
        />
      ) : null}
      {content.fields.map((field) => (
        <View key={field.id} style={styles.custom}>
          <Segments
            label={t.form.fieldName}
            value={field.kind}
            onChange={(kind) => patch(field.id, { kind })}
            options={CUSTOM_FIELD_KINDS.map((kind) => ({
              value: kind,
              label: t.form.fieldTypes[kind],
            }))}
          />
          <Field
            label={t.form.fieldName}
            value={field.label}
            maxLength={200}
            onChangeText={(label) => patch(field.id, { label })}
            trailing={
              <IconButton
                icon={XIcon}
                label={t.form.removeField}
                onPress={() => set(content.fields.filter(({ id }) => id !== field.id))}
              />
            }
          />
          {field.kind === 'hidden' ? (
            <PasswordField
              label={t.form.fieldValue}
              value={field.value}
              onChangeText={(value) => patch(field.id, { value })}
            />
          ) : (
            <Field
              label={t.form.fieldValue}
              value={field.value}
              autoCapitalize={field.kind === 'totp' ? 'none' : undefined}
              onChangeText={(value) => patch(field.id, { value })}
              error={errors.fields?.includes(field.id) ? t.form.invalidKey : undefined}
            />
          )}
        </View>
      ))}
      {content.fields.length < 100 ? (
        <Button
          label={t.form.addField}
          variant="mist"
          onPress={() =>
            set([...content.fields, { id: newFieldId(), kind: 'text', label: '', value: '' }])
          }
        />
      ) : null}
    </>
  );
}

export function SitesFields({ content, onChange }: { content: LoginContent; onChange: Change }) {
  const t = useMessages();
  const urls = content.urls.length ? content.urls : [''];
  const set = (next: string[]) => onChange({ ...content, urls: next });
  return (
    <>
      {urls.map((url, index) => (
        <Field
          key={index}
          label={t.fields.site}
          value={url}
          placeholder={t.form.siteExample}
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={(value) => set(urls.map((old, at) => (at === index ? value : old)))}
          trailing={
            url ? (
              <IconButton
                icon={XIcon}
                label={t.form.removeSite}
                onPress={() => set(urls.filter((_, at) => at !== index))}
              />
            ) : undefined
          }
        />
      ))}
      {urls.length < 50 && urls.every(Boolean) ? (
        <Button label={t.form.addSite} variant="mist" onPress={() => set([...urls, ''])} />
      ) : null}
    </>
  );
}

export function PasswordInput({
  value,
  onChange,
  onGenerate,
}: {
  value: string;
  onChange: (value: string) => void;
  onGenerate: () => void;
}) {
  const t = useMessages();
  const [score, setScore] = useState<StrengthScore>(0);
  useEffect(() => {
    let current = true;
    void passwordStrength(value).then((result) => {
      if (current) setScore(result.score);
    });
    return () => {
      current = false;
    };
  }, [value]);
  return (
    <>
      <PasswordField
        label={t.fields.password}
        value={value}
        onChangeText={onChange}
        extra={<IconButton icon={MagicWandIcon} label={t.form.generate} onPress={onGenerate} />}
      />
      {value ? <Strength score={score} /> : null}
    </>
  );
}

export function Passkeys({ content, onChange }: { content: LoginContent; onChange: Change }) {
  const t = useMessages();
  return content.passkeys.map((passkey) => (
    <Row
      key={passkey.credentialId}
      title={passkey.rpId}
      detail={t.fields.passkey}
      end={
        <IconButton
          icon={XIcon}
          label={t.form.removePasskey}
          onPress={() =>
            onChange({
              ...content,
              passkeys: content.passkeys.filter(
                ({ credentialId }) => credentialId !== passkey.credentialId,
              ),
            })
          }
        />
      }
    />
  ));
}

const styles = StyleSheet.create({ custom: { gap: 8 } });

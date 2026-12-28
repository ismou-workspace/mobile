import { IconButton, SecretRow } from '@ismou-workspace/mobile-ui';
import {
  appOf,
  type CustomField,
  type DecryptedItem,
  type ItemContent,
  identityName,
  type LoginContent,
  siteOf,
} from '@ismou-workspace/pass-contracts/items';
import { useLocale } from '@ismou-workspace/translations/react';
import { ArrowSquareOutIcon, XIcon } from 'phosphor-react-native';
import { Linking } from 'react-native';
import { useMessages } from '../translations';
import { useActions } from '../vault/use-actions';
import { OneTimeCode } from './one-time-code';
import { ValueRow } from './value-row';

interface Props {
  item: DecryptedItem;
  vaultName?: string;
  onEdit?: () => void;
  onStopApp: (packageName: string) => void;
}

/** An item's values in the order of its type; an empty one isn't drawn. A trashed item is read only. */
export function ItemValues({ item, vaultName, onEdit, onStopApp }: Props) {
  const t = useMessages();
  const actions = useActions();
  const content = item.content;
  const copy = (value: string) => {
    void actions.copy(value);
    actions.markUsed(item.id);
  };

  const plain = (label: string, value: string) =>
    value ? <ValueRow key={label} label={label} value={value} onCopy={() => copy(value)} /> : null;
  const secret = (label: string, value: string, key = label) =>
    value ? <SecretRow key={key} label={label} value={value} onCopy={() => copy(value)} /> : null;

  return (
    <>
      {content.type === 'login' ? (
        <Login content={content} copy={copy} onEdit={onEdit} onStopApp={onStopApp} />
      ) : content.type === 'card' ? (
        <>
          {plain(t.fields.holder, content.holder)}
          {secret(t.fields.number, content.number)}
          {plain(
            t.fields.expiry,
            [content.expiryMonth, content.expiryYear].filter(Boolean).join(' / '),
          )}
          {secret(t.fields.securityCode, content.code)}
          {secret(t.fields.pin, content.pin)}
        </>
      ) : content.type === 'identity' ? (
        <>
          {plain(t.fields.name, identityName(content))}
          {plain(t.fields.email, content.email)}
          {plain(t.fields.phone, content.phone)}
          {plain(t.fields.company, content.company)}
          {plain(t.fields.address, addressOf(content))}
        </>
      ) : null}
      {content.fields.map((field) => (
        <Custom key={field.id} field={field} copy={copy} onEdit={onEdit} />
      ))}
      {plain(t.fields.note, content.note)}
      {vaultName ? <ValueRow label={t.fields.vault} value={vaultName} /> : null}
    </>
  );
}

function addressOf(content: Extract<ItemContent, { type: 'identity' }>): string {
  return [
    content.address1,
    content.address2,
    [content.postalCode, content.city].filter(Boolean).join(' '),
    content.state,
    content.country,
  ]
    .filter(Boolean)
    .join('\n');
}

function Custom({
  field,
  copy,
  onEdit,
}: {
  field: CustomField;
  copy: (value: string) => void;
  onEdit?: () => void;
}) {
  if (!field.value) return null;
  if (field.kind === 'totp') {
    return <OneTimeCode label={field.label} secret={field.value} onCopy={copy} onEdit={onEdit} />;
  }
  return field.kind === 'hidden' ? (
    <SecretRow label={field.label} value={field.value} onCopy={() => copy(field.value)} />
  ) : (
    <ValueRow label={field.label} value={field.value} onCopy={() => copy(field.value)} />
  );
}

function Login({
  content,
  copy,
  onEdit,
  onStopApp,
}: {
  content: LoginContent;
  copy: (value: string) => void;
  onEdit?: () => void;
  onStopApp: (packageName: string) => void;
}) {
  const t = useMessages();
  const locale = useLocale();
  return (
    <>
      {content.username ? (
        <ValueRow
          label={t.fields.username}
          value={content.username}
          onCopy={() => copy(content.username)}
        />
      ) : null}
      {content.email ? (
        <ValueRow label={t.fields.email} value={content.email} onCopy={() => copy(content.email)} />
      ) : null}
      {content.password ? (
        <SecretRow
          label={t.fields.password}
          value={content.password}
          onCopy={() => copy(content.password)}
        />
      ) : null}
      {content.totp ? (
        <OneTimeCode label={t.fields.code} secret={content.totp} onCopy={copy} onEdit={onEdit} />
      ) : null}
      {content.passkeys.map((passkey) => (
        <ValueRow
          key={passkey.credentialId}
          label={t.fields.passkey}
          value={t.item.passkeyFor(
            passkey.rpId,
            new Date(passkey.createdAt).toLocaleDateString(locale),
          )}
        />
      ))}
      {content.urls.map((url) => {
        const packageName = appOf(url);
        if (packageName) {
          return (
            <ValueRow
              key={url}
              label={t.fields.app}
              value={packageName}
              extra={
                onEdit ? (
                  <IconButton
                    icon={XIcon}
                    label={t.item.stopApp}
                    onPress={() => onStopApp(packageName)}
                  />
                ) : undefined
              }
            />
          );
        }
        const site = siteOf(url);
        return (
          <ValueRow
            key={url}
            label={t.fields.site}
            value={url}
            onCopy={() => copy(url)}
            extra={
              site ? (
                <IconButton
                  icon={ArrowSquareOutIcon}
                  label={t.item.open}
                  onPress={() => void Linking.openURL(site.origin)}
                />
              ) : undefined
            }
          />
        );
      })}
    </>
  );
}

import {
  Button,
  confirm,
  Dialog,
  Field,
  Link,
  Notice,
  PageHead,
  PasswordField,
  Select,
  Sheet,
  Skeleton,
  TextArea,
  useToast,
} from '@ismou-workspace/mobile-ui';
import {
  type DecryptedItem,
  emptyItemContent,
  generate,
  ITEM_TYPES,
  type ItemContent,
  type ItemType,
  rememberGenerated,
} from '@ismou-workspace/pass-contracts/items';
import { useLocale } from '@ismou-workspace/translations/react';
import { useLocalSearchParams, useNavigation, usePreventRemove, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { type FormErrors, finished, formErrors } from '../domain/form';
import { takeOver } from '../domain/handoff';
import { languageOf } from '../domain/passphrase';
import { useMessages } from '../translations';
import { vault, vaultErrorCode } from '../vault/bridge';
import { useVaultData } from '../vault/data';
import { OtherFields, Passkeys, PasswordInput, SitesFields } from './form-fields';
import { VaultFrame } from './frame';
import { GeneratorPanel } from './generator-panel';

/** A new item (`type`, in `vault`), or the editing of one (`id`): the form, a page. */
export function ItemFormScreen() {
  const {
    id,
    type,
    vault: vaultId,
    title,
    address,
  } = useLocalSearchParams<{
    id?: string;
    type?: string;
    vault?: string;
    /** A new login's name and address, when it is made for an app or a page. */
    title?: string;
    address?: string;
  }>();
  const [password] = useState(takeOver);
  const router = useRouter();
  const locale = useLocale();
  const { items, vaults, settings } = useVaultData();

  if (items === null || !vaults.length) {
    return (
      <VaultFrame head={<PageHead title="" onBack={() => router.back()} />}>
        <Skeleton />
      </VaultFrame>
    );
  }
  const stored = items.find((entry) => entry.id === id);
  if (id && !stored) return <Gone />;
  const kind: ItemType = ITEM_TYPES.find((entry) => entry === type) ?? 'login';
  // A new login starts with a password from the account's generator.
  const start = () => {
    const empty = emptyItemContent(kind);
    if (empty.type !== 'login') return empty;
    return {
      ...empty,
      title: title ?? empty.title,
      urls: address ? [address] : empty.urls,
      password: password ?? generate(settings.generator, languageOf(locale)),
    };
  };
  return (
    <Form
      stored={stored}
      start={start}
      startVault={
        stored?.vaultId ?? vaults.find((entry) => entry.id === vaultId)?.id ?? vaults[0]?.id ?? ''
      }
    />
  );
}

function Gone() {
  const t = useMessages().list;
  const router = useRouter();
  return (
    <VaultFrame
      head={<PageHead title={t.gone.title} sentence={t.gone.text} onBack={() => router.back()} />}
    >
      {null}
    </VaultFrame>
  );
}

function Form({
  stored,
  start,
  startVault,
}: {
  stored?: DecryptedItem;
  start: () => ItemContent;
  startVault: string;
}) {
  const t = useMessages();
  const locale = useLocale();
  const router = useRouter();
  const navigation = useNavigation();
  const toast = useToast();
  const { items, vaults, reload, saveSettings } = useVaultData();
  // The item as it was opened: what was typed is compared with it, and its revision is the one saved over.
  const [opened] = useState(stored);
  const [first] = useState<ItemContent>(() => stored?.content ?? start());
  const [content, setContent] = useState(first);
  const [vaultId, setVaultId] = useState(startVault);
  const [more, setMore] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [busy, setBusy] = useState(false);
  const [unanswered, setUnanswered] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [mine, setMine] = useState<ItemContent>();
  const [generating, setGenerating] = useState(false);
  // Set once saved: the form is left then, without asking.
  const [saved, setSaved] = useState(false);
  const generated = useRef(opened ? '' : first.type === 'login' ? first.password : '');

  const dirty = JSON.stringify(content) !== JSON.stringify(first);

  // Leaving with something typed asks first.
  usePreventRemove(dirty && !saved, ({ data }) =>
    confirm({
      title: t.form.discard.title,
      confirmLabel: t.form.discard.discard,
      cancelLabel: t.form.discard.keep,
      danger: true,
      onConfirm: () => navigation.dispatch(data.action),
    }),
  );
  useEffect(() => {
    if (saved) router.back();
  }, [saved, router]);

  const save = async (revision = opened?.revision) => {
    const next = finished(content);
    const problems = formErrors(next);
    setErrors(problems);
    if (Object.keys(problems).length) return;
    setBusy(true);
    setUnanswered(false);
    setConflict(false);
    try {
      if (opened) {
        await vault.updateItem(opened.id, next, revision);
        if (vaultId !== opened.vaultId) await vault.changeItems([{ id: opened.id, vaultId }]);
        toast({ message: t.actions.changes });
      } else {
        const made = await vault.createItem(next.type, next, vaultId);
        toast({
          message: t.actions.saved(next.title),
          undo: () => vault.setTrashed(made.id, true).then(reload),
        });
      }
      if (next.type === 'login' && next.password && next.password === generated.current) {
        await saveSettings((current) => rememberGenerated(current, next.password)).catch(
          () => undefined,
        );
      }
      await reload();
      setSaved(true);
    } catch (error) {
      if (vaultErrorCode(error) === 'REVISION_CONFLICT') {
        await reload();
        setConflict(true);
      } else setUnanswered(true);
    } finally {
      setBusy(false);
    }
  };

  const latest = items?.find((entry) => entry.id === opened?.id);
  const change = (next: ItemContent) => {
    setContent(next);
    setMine(undefined);
  };

  return (
    <VaultFrame
      head={
        <PageHead
          title={opened ? t.form.editTitle : t.form.newTitle[content.type]}
          onBack={() => router.back()}
          actions={
            <Button
              label={opened ? t.form.save : t.form.add}
              size="small"
              busy={busy}
              onPress={() => void save()}
            />
          }
        />
      }
    >
      <KeyboardAwareScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        bottomOffset={24}
      >
        {unanswered ? (
          <Notice
            tone="coral"
            title={t.form.failed.title}
            text={t.form.failed.text}
            action={{ label: t.form.failed.retry, onPress: () => void save() }}
          />
        ) : null}
        {mine ? (
          <Link
            label={t.form.conflict.back}
            onPress={() => {
              setContent(mine);
              setMine(undefined);
            }}
          />
        ) : null}
        <Field
          label={t.fields.title}
          value={content.title}
          maxLength={500}
          onChangeText={(title) => change({ ...content, title })}
          error={errors.title ? t.form.titleRequired : undefined}
        />
        {vaults.length > 1 ? (
          <Select
            label={t.fields.vault}
            value={vaultId}
            onChange={setVaultId}
            options={vaults.map((entry) => ({ value: entry.id, label: entry.name }))}
          />
        ) : null}
        <TypeFields
          content={content}
          onChange={change}
          errors={errors}
          onGenerate={() => setGenerating(true)}
        />
        {content.type === 'note' ? (
          <TextArea
            label={t.fields.note}
            value={content.note}
            maxLength={50_000}
            onChangeText={(note) => change({ ...content, note })}
          />
        ) : null}
        {more ? (
          <MoreFields content={content} onChange={change} errors={errors} />
        ) : (
          <Link label={t.form.more[content.type]} onPress={() => setMore(true)} />
        )}
      </KeyboardAwareScrollView>
      <Dialog
        visible={conflict}
        onClose={() => setConflict(false)}
        title={t.form.conflict.title}
        text={t.form.conflict.text(latest ? new Date(latest.updatedAt).toLocaleString(locale) : '')}
        actions={[
          {
            label: t.form.conflict.view,
            variant: 'mist',
            onPress: () => {
              setConflict(false);
              if (!latest) return;
              setMine(content);
              setContent(latest.content);
            },
          },
          {
            label: t.form.conflict.mine,
            onPress: () => void save(latest?.revision),
          },
        ]}
      />
      <Sheet
        visible={generating}
        onClose={() => setGenerating(false)}
        title={t.generator.dialogTitle}
      >
        <GeneratorPanel
          onUse={(value) => {
            if (content.type === 'login') change({ ...content, password: value });
            generated.current = value;
            setGenerating(false);
          }}
        />
      </Sheet>
    </VaultFrame>
  );
}

interface TypeProps {
  content: ItemContent;
  onChange: (content: ItemContent) => void;
  errors: FormErrors;
}

/** The fields of a type seen at once. */
function TypeFields({
  content,
  onChange,
  errors,
  onGenerate,
}: TypeProps & { onGenerate: () => void }) {
  const t = useMessages();
  if (content.type === 'login') {
    return (
      <>
        <Field
          label={t.fields.username}
          value={content.username}
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={(username) => onChange({ ...content, username })}
        />
        <Field
          label={t.fields.email}
          value={content.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={(email) => onChange({ ...content, email })}
        />
        <PasswordInput
          value={content.password}
          onChange={(password) => onChange({ ...content, password })}
          onGenerate={onGenerate}
        />
        <SitesFields content={content} onChange={onChange} />
      </>
    );
  }
  if (content.type === 'card') {
    return (
      <>
        <Field
          label={t.fields.holder}
          value={content.holder}
          onChangeText={(holder) => onChange({ ...content, holder })}
        />
        <Field
          label={t.fields.number}
          value={content.number}
          keyboardType="number-pad"
          maxLength={40}
          onChangeText={(number) => onChange({ ...content, number })}
        />
        <Field
          label={t.fields.expiryMonth}
          value={content.expiryMonth}
          keyboardType="number-pad"
          maxLength={2}
          onChangeText={(expiryMonth) => onChange({ ...content, expiryMonth })}
          error={errors.expiryMonth ? t.form.invalidMonth : undefined}
        />
        <Field
          label={t.fields.expiryYear}
          value={content.expiryYear}
          keyboardType="number-pad"
          maxLength={4}
          onChangeText={(expiryYear) => onChange({ ...content, expiryYear })}
          error={errors.expiryYear ? t.form.invalidYear : undefined}
        />
        <PasswordField
          label={t.fields.securityCode}
          value={content.code}
          keyboardType="number-pad"
          maxLength={10}
          onChangeText={(code) => onChange({ ...content, code })}
        />
        <PasswordField
          label={t.fields.pin}
          value={content.pin}
          keyboardType="number-pad"
          maxLength={12}
          onChangeText={(pin) => onChange({ ...content, pin })}
        />
      </>
    );
  }
  if (content.type === 'identity') {
    const field = (
      key: 'firstName' | 'lastName' | 'email' | 'phone' | 'address1' | 'postalCode' | 'city',
      label: string,
    ) => (
      <Field
        label={label}
        value={content[key]}
        onChangeText={(value) => onChange({ ...content, [key]: value })}
      />
    );
    return (
      <>
        {field('firstName', t.fields.firstName)}
        {field('lastName', t.fields.lastName)}
        {field('email', t.fields.email)}
        {field('phone', t.fields.phone)}
        {field('address1', t.fields.address)}
        {field('postalCode', t.fields.postalCode)}
        {field('city', t.fields.city)}
      </>
    );
  }
  return null;
}

/** The rest, under "More". */
function MoreFields({ content, onChange, errors }: TypeProps) {
  const t = useMessages();
  return (
    <>
      {content.type === 'login' ? (
        <>
          <Field
            label={t.form.setupKey}
            hint={t.form.setupKeyHint}
            value={content.totp}
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={(totp) => onChange({ ...content, totp })}
            error={errors.totp ? t.form.invalidKey : undefined}
          />
          <Passkeys content={content} onChange={onChange} />
        </>
      ) : null}
      {content.type === 'identity'
        ? (['middleName', 'company', 'address2', 'state', 'country'] as const).map((key) => (
            <Field
              key={key}
              label={t.fields[key]}
              value={content[key]}
              onChangeText={(value) => onChange({ ...content, [key]: value })}
            />
          ))
        : null}
      <OtherFields
        content={content}
        onChange={onChange}
        errors={errors}
        withNote={content.type !== 'note'}
      />
    </>
  );
}

const styles = StyleSheet.create({ content: { padding: 16, gap: 16 } });

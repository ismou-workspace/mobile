import {
  Banner,
  Button,
  EmptyState,
  Field,
  FormSection,
  ListRow,
  Loading,
  notify,
  SecureField,
  SegmentedControl,
  Switch,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { Stack, useRouter } from 'expo-router';
import { DeviceMobileIcon, ShuffleIcon, XIcon } from 'phosphor-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { contentFor, type DraftProblem, draftProblems, newFieldId } from '../domain/form';
import {
  DEFAULT_GENERATOR_OPTIONS,
  type GeneratorOptions,
  generatePassword,
} from '../domain/generator';
import {
  type CardDraft,
  CUSTOM_FIELD_KINDS,
  type CustomField,
  type Draft,
  draftOf,
  emptyDraft,
  type IdentityDraft,
  type ItemKind,
  type LoginDraft,
  newCustomField,
  type Raw,
} from '../domain/items';
import { appOf, type Caller, withCallerLink } from '../domain/linking';
import { cryptoRandomInt } from '../random';
import { useMessages } from '../translations';
import { type VaultItem, vault, vaultErrorCode } from '../vault/bridge';
import { useVaultItems, useVaultSettings } from '../vault/use-vault';
import { useVault } from '../vault/vault-gate';

interface ItemFormScreenProps {
  /** The kind of a new item (`undefined` for an edit). */
  kind: ItemKind | undefined;
  /** The item edited; `undefined` for a new one. */
  id: string | undefined;
  /** Opened by a picker's "New login": the caller's address is saved with the item, then picked. */
  forPick: boolean;
}

/**
 * The form of an item, of any kind: a new one (from the list, or from a picker's "New login") or an
 * edit. Saved through the vault: the content is the item's own, with what the form changed over it.
 */
export function ItemFormScreen({ kind, id, forPick }: ItemFormScreenProps) {
  const t = useMessages();
  const { status } = useVault();
  const unlocked = status?.state === 'unlocked';
  const { items } = useVaultItems(unlocked);
  const { settings } = useVaultSettings(unlocked);
  const [pickCaller, setPickCaller] = useState<Caller | null>(null);
  const [pickChecked, setPickChecked] = useState(!forPick);

  useEffect(() => {
    if (!forPick) return;
    vault
      .pendingFlow()
      .then((flow) => {
        if (flow?.kind === 'pick' && flow.pick.purpose === 'save-login') {
          setPickCaller(flow.pick.caller);
        }
      })
      .catch(() => undefined)
      .finally(() => setPickChecked(true));
  }, [forPick]);

  if (!pickChecked || (id !== undefined && items === null))
    return <Loading label={t.form.editTitle} />;
  const existing = id === undefined ? undefined : items?.find((candidate) => candidate.id === id);
  if (id !== undefined && existing === undefined) return <EmptyState title={t.item.missing} />;
  const itemKind: ItemKind = existing?.kind ?? kind ?? 'login';

  return (
    <Editor
      key={existing?.id ?? `new-${itemKind}`}
      kind={itemKind}
      existing={existing}
      generator={settings?.generator ?? DEFAULT_GENERATOR_OPTIONS}
      pickCaller={pickCaller}
    />
  );
}

interface EditorProps {
  kind: ItemKind;
  existing: VaultItem | undefined;
  generator: GeneratorOptions;
  pickCaller: Caller | null;
}

function Editor({ kind, existing, generator, pickCaller }: EditorProps) {
  const colors = useColors();
  const t = useMessages();
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() =>
    existing ? draftOf(existing.kind, existing.content) : emptyDraft(kind),
  );
  const [problems, setProblems] = useState<DraftProblem[]>([]);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  /** Changes some of the draft's values, the others kept. */
  const update = (changes: Raw) => setDraft((current) => ({ ...current, ...changes }) as Draft);

  const generate = () => {
    update({ password: generatePassword(generator, cryptoRandomInt) });
    notify(t.form.generated);
  };

  const save = async () => {
    if (busy) return;
    const found = draftProblems(draft);
    setProblems(found);
    if (found.length > 0) return;
    setBusy(true);
    setFailure(null);
    try {
      const target =
        pickCaller && draft.type === 'login'
          ? { ...draft, urls: withCallerLink(draft.urls, pickCaller) }
          : draft;
      const content = contentFor(existing?.content, target);
      if (existing) {
        await vault.updateItem(existing.id, content);
        router.back();
      } else {
        const created = await vault.createItem(kind, content);
        if (pickCaller) {
          await vault.completePick({ itemId: created.id, link: 'once' });
          router.navigate('/');
        } else {
          router.back();
        }
      }
    } catch (error) {
      setFailure(saveFailure(vaultErrorCode(error), t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAwareScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
      bottomOffset={24}
    >
      <Stack.Screen options={{ title: existing ? t.form.editTitle : t.form.newKind[kind] }} />
      <Field
        label={t.form.name}
        value={draft.title}
        onChangeText={(title) => update({ title })}
        error={problems.includes('name') ? t.form.nameRequired : undefined}
      />
      {draft.type === 'login' ? (
        <LoginFields draft={draft} update={update} problems={problems} onGenerate={generate} />
      ) : null}
      {draft.type === 'card' ? <CardFields draft={draft} update={update} /> : null}
      {draft.type === 'identity' ? <IdentityFields draft={draft} update={update} /> : null}

      <Field
        label={t.form.note}
        value={draft.note}
        onChangeText={(note) => update({ note })}
        multiline
      />

      <FormSection title={t.form.fields}>
        {draft.fields.map((field) => (
          <CustomFieldRow
            key={field.id}
            field={field}
            onChange={(next) =>
              update({
                fields: draft.fields.map((other) => (other.id === field.id ? next : other)),
              })
            }
            onRemove={() =>
              update({ fields: draft.fields.filter((other) => other.id !== field.id) })
            }
          />
        ))}
        <Button
          label={t.form.addField}
          tone="secondary"
          onPress={() =>
            update({ fields: [...draft.fields, newCustomField(newFieldId(cryptoRandomInt))] })
          }
        />
      </FormSection>

      <ListRow
        title={t.form.favourite}
        trailing={
          <Switch
            value={draft.favorite}
            label={t.form.favourite}
            onValueChange={(favorite) => update({ favorite })}
          />
        }
      />

      {failure ? <Banner tone="danger" message={failure} /> : null}
      <Button label={t.form.save} onPress={() => void save()} busy={busy} />
    </KeyboardAwareScrollView>
  );
}

/** What a failed save says, by its code. */
function saveFailure(
  code: ReturnType<typeof vaultErrorCode>,
  t: ReturnType<typeof useMessages>,
): string {
  switch (code) {
    case 'REVISION_CONFLICT':
      return t.form.conflict;
    case 'OFFLINE':
      return t.unlock.offline;
    default:
      return t.form.saveFailed;
  }
}

function LoginFields({
  draft,
  update,
  problems,
  onGenerate,
}: {
  draft: LoginDraft;
  update: (changes: Raw) => void;
  problems: readonly DraftProblem[];
  onGenerate: () => void;
}) {
  const colors = useColors();
  const t = useMessages();
  const addresses = draft.urls.map((url, index) => ({ url, index }));
  const websites = addresses.filter((entry) => appOf(entry.url) === undefined);
  const apps = addresses.filter((entry) => appOf(entry.url) !== undefined);
  const setUrl = (index: number, value: string) =>
    update({ urls: draft.urls.map((url, at) => (at === index ? value : url)) });
  const removeUrl = (index: number) => update({ urls: draft.urls.filter((_, at) => at !== index) });

  return (
    <>
      <FormSection title={t.form.signIn}>
        <Field
          label={t.form.username}
          value={draft.username}
          onChangeText={(username) => update({ username })}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Field
          label={t.form.email}
          value={draft.email}
          onChangeText={(email) => update({ email })}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <SecureField
          label={t.form.password}
          value={draft.password}
          onChangeText={(password) => update({ password })}
          autoCapitalize="none"
          autoCorrect={false}
          showLabel={t.form.show}
          hideLabel={t.form.hide}
          generate={
            <Pressable
              onPress={onGenerate}
              accessibilityRole="button"
              accessibilityLabel={t.form.generate}
              hitSlop={12}
              style={styles.action}
            >
              <ShuffleIcon size={20} color={colors.muted} />
            </Pressable>
          }
        />
        <Field
          label={t.form.totp}
          hint={t.form.totpHint}
          error={problems.includes('totp') ? t.form.totpInvalid : undefined}
          value={draft.totp}
          onChangeText={(totp) => update({ totp })}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </FormSection>

      <FormSection title={t.form.websites}>
        {websites.map(({ url, index }, position) => (
          <Field
            key={index}
            label={t.form.website(position + 1)}
            value={url}
            onChangeText={(value) => setUrl(index, value)}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            trailing={
              <Pressable
                onPress={() => removeUrl(index)}
                accessibilityRole="button"
                accessibilityLabel={t.form.removeWebsite}
                hitSlop={12}
                style={styles.action}
              >
                <XIcon size={18} color={colors.muted} />
              </Pressable>
            }
          />
        ))}
        <Button
          label={t.form.addWebsite}
          tone="secondary"
          onPress={() => update({ urls: [...draft.urls, ''] })}
        />
      </FormSection>

      <FormSection title={t.form.apps} footer={apps.length === 0 ? t.form.noApps : undefined}>
        {apps.map(({ url, index }) => {
          const name = appOf(url) ?? url;
          return (
            <ListRow
              key={index}
              title={name}
              icon={DeviceMobileIcon}
              trailing={
                <Pressable
                  onPress={() => removeUrl(index)}
                  accessibilityRole="button"
                  accessibilityLabel={t.form.removeApp(name)}
                  hitSlop={12}
                  style={styles.action}
                >
                  <XIcon size={18} color={colors.muted} />
                </Pressable>
              }
            />
          );
        })}
      </FormSection>
    </>
  );
}

function CardFields({ draft, update }: { draft: CardDraft; update: (changes: Raw) => void }) {
  const t = useMessages();
  return (
    <FormSection title={t.form.card}>
      <Field
        label={t.form.cardholder}
        value={draft.holder}
        onChangeText={(holder) => update({ holder })}
        autoCapitalize="words"
      />
      <Field
        label={t.form.number}
        value={draft.number}
        onChangeText={(number) => update({ number })}
        keyboardType="number-pad"
        autoCorrect={false}
      />
      <Field
        label={t.form.expiryMonth}
        value={draft.expiryMonth}
        onChangeText={(expiryMonth) => update({ expiryMonth })}
        keyboardType="number-pad"
        maxLength={2}
      />
      <Field
        label={t.form.expiryYear}
        value={draft.expiryYear}
        onChangeText={(expiryYear) => update({ expiryYear })}
        keyboardType="number-pad"
        maxLength={4}
      />
      <SecureField
        label={t.form.securityCode}
        value={draft.code}
        onChangeText={(code) => update({ code })}
        keyboardType="number-pad"
        autoCorrect={false}
        showLabel={t.form.show}
        hideLabel={t.form.hide}
      />
      <SecureField
        label={t.form.pin}
        value={draft.pin}
        onChangeText={(pin) => update({ pin })}
        keyboardType="number-pad"
        autoCorrect={false}
        showLabel={t.form.show}
        hideLabel={t.form.hide}
      />
    </FormSection>
  );
}

function IdentityFields({
  draft,
  update,
}: {
  draft: IdentityDraft;
  update: (changes: Raw) => void;
}) {
  const t = useMessages();
  const text = (
    label: string,
    key: Exclude<keyof IdentityDraft, 'type' | 'title' | 'note' | 'favorite' | 'fields'>,
    options: {
      keyboardType?: 'email-address' | 'phone-pad';
      autoCapitalize?: 'words' | 'none';
    } = {},
  ) => (
    <Field
      key={key}
      label={label}
      value={draft[key]}
      onChangeText={(value) => update({ [key]: value })}
      keyboardType={options.keyboardType}
      autoCapitalize={options.autoCapitalize ?? 'words'}
      autoCorrect={false}
    />
  );
  return (
    <FormSection title={t.form.identity}>
      {text(t.form.firstName, 'firstName')}
      {text(t.form.middleName, 'middleName')}
      {text(t.form.lastName, 'lastName')}
      {text(t.form.email, 'email', { keyboardType: 'email-address', autoCapitalize: 'none' })}
      {text(t.form.phone, 'phone', { keyboardType: 'phone-pad' })}
      {text(t.form.company, 'company')}
      {text(t.form.address1, 'address1')}
      {text(t.form.address2, 'address2')}
      {text(t.form.city, 'city')}
      {text(t.form.postalCode, 'postalCode', { autoCapitalize: 'none' })}
      {text(t.form.state, 'state')}
      {text(t.form.country, 'country')}
    </FormSection>
  );
}

function CustomFieldRow({
  field,
  onChange,
  onRemove,
}: {
  field: CustomField;
  onChange: (next: CustomField) => void;
  onRemove: () => void;
}) {
  const t = useMessages();
  const kinds = CUSTOM_FIELD_KINDS.map((value) => ({ value, label: t.form.fieldKinds[value] }));
  const valueProps = {
    label: t.form.fieldValue,
    value: field.value,
    onChangeText: (value: string) => onChange({ ...field, value }),
    autoCapitalize: 'none' as const,
    autoCorrect: false,
  };
  return (
    <View style={styles.custom}>
      <Field
        label={t.form.fieldLabel}
        value={field.label}
        onChangeText={(label) => onChange({ ...field, label })}
      />
      <SegmentedControl
        options={kinds}
        value={field.kind}
        onChange={(kind) => onChange({ ...field, kind })}
      />
      {field.kind === 'text' ? (
        <Field {...valueProps} />
      ) : (
        <SecureField {...valueProps} showLabel={t.form.show} hideLabel={t.form.hide} />
      )}
      <Button label={t.form.removeField} tone="destructive" onPress={onRemove} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 20 },
  action: { padding: 4 },
  custom: { gap: 10 },
});

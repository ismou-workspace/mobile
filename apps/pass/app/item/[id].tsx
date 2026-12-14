import {
  Button,
  CopyRow,
  confirm,
  EmptyState,
  FormSection,
  LetterMark,
  ListRow,
  Loading,
  notify,
  Switch,
  Text,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { DeviceMobileIcon, GlobeIcon, XIcon } from 'phosphor-react-native';
import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { copyText } from '../../src/clipboard';
import {
  type CustomField,
  draftOf,
  lastUsedOf,
  patchContent,
  type Raw,
  subtitleOf,
} from '../../src/domain/items';
import { appOf, hostOf } from '../../src/domain/linking';
import { OneTimeCode } from '../../src/screens/one-time-code';
import { useMessages } from '../../src/translations';
import { vault } from '../../src/vault/bridge';
import { useVaultItems } from '../../src/vault/use-vault';
import { useVault } from '../../src/vault/vault-gate';

/** A link as the item keeps it, opened in the browser (a bare host gets https). */
function addressOf(url: string): string {
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(url) ? url : `https://${url}`;
}

/** An item's one screen: its values (copied, the secret ones hidden until shown), its actions. */
export default function ItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const t = useMessages();
  const router = useRouter();
  const { status } = useVault();
  const { items, reload } = useVaultItems(status?.state === 'unlocked');
  const [revealed, setRevealed] = useState<Record<string, boolean>>({});

  if (items === null) return <Loading label={t.item.untitled} />;
  const item = items.find((candidate) => candidate.id === id);
  if (!item) return <EmptyState title={t.item.missing} />;

  const draft = draftOf(item.kind, item.content);
  const title = draft.title || t.item.untitled;
  const subtitle = subtitleOf(item.kind, item.content);

  const copy = (value: string) => {
    copyText(value)
      .then(() => notify(t.item.copied))
      .catch(() => notify(t.item.actionFailed));
  };

  const toggle = (key: string) => setRevealed((shown) => ({ ...shown, [key]: !shown[key] }));

  /** Writes the item's content, then reads the items again. */
  const write = async (content: Raw) => {
    try {
      await vault.updateItem(item.id, content);
      reload();
    } catch {
      notify(t.item.actionFailed);
    }
  };

  /** A value that is hidden until its eye is opened (a password, a card's number or code). */
  const secret = (key: string, label: string, value: string) => (
    <CopyRow
      key={key}
      label={label}
      value={value}
      masked={!revealed[key]}
      copyLabel={t.item.copy}
      onCopy={copy}
    />
  );

  const plain = (label: string, value: string) =>
    value ? (
      <CopyRow key={label} label={label} value={value} copyLabel={t.item.copy} onCopy={copy} />
    ) : null;

  const fieldRow = (field: CustomField) => {
    const label = field.label || t.form.fieldLabel;
    if (field.kind === 'totp') {
      return <OneTimeCode key={field.id} secret={field.value} onCopy={copy} />;
    }
    if (field.kind === 'hidden') return secret(field.id, label, field.value);
    return plain(label, field.value);
  };

  const trashItem = () =>
    confirm({
      title: t.item.trashTitle,
      message: t.item.trashMessage,
      confirmLabel: t.item.moveToTrash,
      cancelLabel: t.common.cancel,
      onConfirm: () => {
        vault
          .setTrashed(item.id, true)
          .then(() => router.back())
          .catch(() => notify(t.item.actionFailed));
      },
    });

  const deleteItem = () =>
    confirm({
      title: t.item.deleteTitle,
      message: t.item.deleteMessage,
      confirmLabel: t.item.delete,
      cancelLabel: t.common.cancel,
      onConfirm: () => {
        vault
          .deleteItem(item.id)
          .then(() => router.back())
          .catch(() => notify(t.item.actionFailed));
      },
    });

  const restoreItem = () => {
    vault
      .setTrashed(item.id, false)
      .then(reload)
      .catch(() => notify(t.item.actionFailed));
  };

  const lastUsed = lastUsedOf(item.content);
  const webUrls = draft.type === 'login' ? draft.urls.filter((url) => !appOf(url)) : [];
  const appUrls = draft.type === 'login' ? draft.urls.filter((url) => appOf(url)) : [];

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.page}>
      <Stack.Screen options={{ title }} />
      <View style={styles.header}>
        <LetterMark title={title} size={56} />
        <View style={styles.headerText}>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: colors.muted }]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>

      {draft.type === 'login' ? (
        <>
          <FormSection title={t.item.signIn}>
            {plain(t.item.username, draft.username)}
            {plain(t.item.email, draft.email)}
            {draft.password ? secret('password', t.item.password, draft.password) : null}
            {draft.password ? (
              <Button
                label={revealed.password ? t.item.hide : t.item.show}
                tone="secondary"
                onPress={() => toggle('password')}
              />
            ) : null}
          </FormSection>
          {draft.totp ? (
            <FormSection title={t.item.oneTimeCode}>
              <OneTimeCode secret={draft.totp} onCopy={copy} />
            </FormSection>
          ) : null}
          {webUrls.length > 0 ? (
            <FormSection title={t.item.websites}>
              {webUrls.map((url) => (
                <ListRow
                  key={url}
                  title={hostOf(url) ?? url}
                  description={url}
                  icon={GlobeIcon}
                  chevron
                  onPress={() =>
                    Linking.openURL(addressOf(url)).catch(() => notify(t.item.actionFailed))
                  }
                />
              ))}
            </FormSection>
          ) : null}
          {appUrls.length > 0 ? (
            <FormSection title={t.item.apps}>
              {appUrls.map((url) => {
                const packageName = appOf(url) ?? url;
                return (
                  <ListRow
                    key={url}
                    title={packageName}
                    description={t.item.appTarget}
                    icon={DeviceMobileIcon}
                    trailing={
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={t.item.removeApp(packageName)}
                        hitSlop={12}
                        onPress={() =>
                          void write(
                            patchContent(item.content, {
                              ...draft,
                              urls: draft.urls.filter((other) => other !== url),
                            }),
                          )
                        }
                      >
                        <XIcon size={18} color={colors.muted} />
                      </Pressable>
                    }
                  />
                );
              })}
            </FormSection>
          ) : null}
        </>
      ) : null}

      {draft.type === 'card' ? (
        <FormSection title={t.item.card}>
          {plain(t.item.cardholder, draft.holder)}
          {draft.number ? secret('number', t.item.number, draft.number) : null}
          {draft.expiryMonth || draft.expiryYear
            ? plain(t.item.expiry, `${draft.expiryMonth}/${draft.expiryYear}`)
            : null}
          {draft.code ? secret('code', t.item.securityCode, draft.code) : null}
          {draft.pin ? secret('pin', t.item.pin, draft.pin) : null}
        </FormSection>
      ) : null}

      {draft.type === 'identity' ? (
        <FormSection title={t.item.identity}>
          {plain(t.item.firstName, draft.firstName)}
          {plain(t.item.middleName, draft.middleName)}
          {plain(t.item.lastName, draft.lastName)}
          {plain(t.item.email, draft.email)}
          {plain(t.item.phone, draft.phone)}
          {plain(t.item.company, draft.company)}
          {plain(t.item.address, draft.address1)}
          {plain(t.item.address2, draft.address2)}
          {plain(t.item.city, draft.city)}
          {plain(t.item.postalCode, draft.postalCode)}
          {plain(t.item.state, draft.state)}
          {plain(t.item.country, draft.country)}
        </FormSection>
      ) : null}

      {draft.type === 'note' || draft.note ? (
        <FormSection title={t.item.note}>
          <Text selectable style={styles.note}>
            {draft.note}
          </Text>
        </FormSection>
      ) : null}

      {draft.fields.length > 0 ? (
        <FormSection title={t.item.fields}>{draft.fields.map(fieldRow)}</FormSection>
      ) : null}

      <FormSection title={t.item.details}>
        <ListRow
          title={t.item.favourite}
          trailing={
            <Switch
              value={draft.favorite}
              label={t.item.favourite}
              disabled={item.trashed}
              onValueChange={(favorite) =>
                void write(patchContent(item.content, { ...draft, favorite }))
              }
            />
          }
        />
      </FormSection>

      {lastUsed ? (
        <Text style={[styles.subtitle, { color: colors.muted }]}>
          {t.item.lastUsed(new Date(lastUsed).toLocaleString())}
        </Text>
      ) : null}

      <View style={styles.actions}>
        {item.trashed ? (
          <>
            <Button label={t.item.restore} tone="secondary" onPress={restoreItem} />
            <Button label={t.item.deleteForever} tone="destructive" onPress={deleteItem} />
          </>
        ) : (
          <>
            <Button
              label={t.item.edit}
              onPress={() => router.push({ pathname: '/item/form', params: { id: item.id } })}
            />
            <Button label={t.item.moveToTrash} tone="destructive" onPress={trashItem} />
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 4 },
  headerText: { flex: 1, gap: 2 },
  title: { fontSize: 20, fontWeight: '600' },
  subtitle: { fontSize: 14 },
  note: { fontSize: 15, lineHeight: 22 },
  actions: { gap: 10 },
});

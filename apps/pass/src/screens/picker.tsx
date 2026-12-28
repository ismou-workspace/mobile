import {
  Button,
  Empty,
  Field,
  GroupTitle,
  IconButton,
  ItemMark,
  PageHead,
  PageState,
  Row,
  Sheet,
  Skeleton,
  Text,
} from '@ismou-workspace/mobile-ui';
import {
  type DecryptedItem,
  itemSubtitle,
  siteIconHostOf,
  totpCode,
} from '@ismou-workspace/pass-contracts/items';
import { usePreventRemove, useRouter } from 'expo-router';
import { ClockIcon } from 'phosphor-react-native';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { callerAddress, callerLabel } from '../domain/caller';
import { candidatesFor, type PickRequest } from '../domain/picker';
import { useMessages } from '../translations';
import { vault } from '../vault/bridge';
import { useVaultData } from '../vault/data';
import { useActions } from '../vault/use-actions';
import { useSiteIcons } from '../vault/use-site-icons';
import { PassMark } from './pass-mark';

/** The id a save takes for a login not made yet (`NEW_ITEM` in the module). */
const NEW_ITEM = 'new';

const cancel = () => void vault.completePick({ cancelled: true }).catch(() => undefined);

/** "Choose": what Android asks Pass to fill or to save into, the items linked to the caller first. */
export function PickerScreen() {
  const router = useRouter();
  const [request, setRequest] = useState<PickRequest | null>(null);

  useEffect(() => {
    void vault
      .pendingFlow()
      .catch(() => null)
      .then((flow) => (flow?.kind === 'pick' ? setRequest(flow.pick) : router.replace('/')));
  }, [router]);

  return request ? <Choice request={request} /> : <Skeleton />;
}

function Choice({ request }: { request: PickRequest }) {
  const t = useMessages();
  const router = useRouter();
  const actions = useActions();
  const { items } = useVaultData();
  const [query, setQuery] = useState('');
  const [asked, setAsked] = useState<DecryptedItem | null>(null);
  const label = callerLabel(request.caller);

  // Leaving the screen is an answer too: nothing is filled.
  usePreventRemove(true, cancel);

  const all = candidatesFor(items ?? [], request);
  const found = candidatesFor(items ?? [], request, query);
  const icons = useSiteIcons(
    [...found.linked, ...found.others].flatMap((item) => siteIconHostOf(item.content) ?? []),
  );

  const answer = (itemId: string, link: 'once' | 'always' = 'once') =>
    void vault.completePick({ itemId, link }).catch(cancel);

  const choose = (item: DecryptedItem, linked: boolean) => {
    // Only a fill writes the link, and only a login has addresses.
    if (!linked && request.purpose === 'fill' && request.kind === 'login') setAsked(item);
    else answer(item.id);
  };

  const create = () => {
    if (request.purpose !== 'fill') return answer(NEW_ITEM);
    router.push({
      pathname: '/item/form',
      params: { type: 'login', title: label, address: callerAddress(request.caller) },
    });
  };

  if (request.kind === 'passkey' && items && !all.linked.length && !all.others.length) {
    return (
      <PageState
        mark={<PassMark />}
        title={t.picker.noPasskey.title}
        text={t.picker.noPasskey.text}
        action={{ label: t.picker.close, onPress: cancel }}
      />
    );
  }

  const rows = (list: readonly DecryptedItem[], linked: boolean) =>
    list.map((item) => {
      const title = item.content.title || t.list.untitled;
      const icon = icons[siteIconHostOf(item.content) ?? ''];
      const secret = item.content.type === 'login' ? item.content.totp : '';
      return (
        <Row
          key={item.id}
          media={<ItemMark title={title} picture={icon ? { uri: icon } : undefined} />}
          title={title}
          detail={itemSubtitle(item.content) || undefined}
          onPress={() => choose(item, linked)}
          end={
            secret ? (
              <IconButton
                icon={ClockIcon}
                label={t.picker.copyCode(title)}
                onPress={() => {
                  const current = totpCode(secret, Date.now());
                  if (current) void actions.copy(current.code);
                }}
              />
            ) : undefined
          }
        />
      );
    });

  return (
    <SafeAreaView style={styles.page}>
      <PageHead
        title={
          request.kind === 'card'
            ? t.picker.cards(label)
            : request.kind === 'identity'
              ? t.picker.identities(label)
              : t.picker.logins(label)
        }
        onBack={cancel}
      />
      <View style={styles.search}>
        <Field label={t.picker.search} value={query} onChangeText={setQuery} />
      </View>
      <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
        {items === null ? <Skeleton /> : null}
        {found.linked.length ? (
          <>
            <GroupTitle>{t.picker.linked}</GroupTitle>
            {rows(found.linked, true)}
          </>
        ) : null}
        {found.others.length ? (
          <>
            <GroupTitle>{t.list.others}</GroupTitle>
            {rows(found.others, false)}
          </>
        ) : null}
        {items && !found.linked.length && !found.others.length ? (
          <Empty title={t.picker.nothing} />
        ) : null}
      </ScrollView>
      {request.kind === 'login' ? (
        <View style={styles.foot}>
          <Button label={t.picker.newLogin} variant="mist" size="tall" wide onPress={create} />
        </View>
      ) : null}
      <Sheet
        visible={asked !== null}
        onClose={() => setAsked(null)}
        title={t.picker.use.title(asked?.content.title || t.list.untitled)}
      >
        <View style={styles.sheet}>
          <Text>{t.picker.use.text(label)}</Text>
          <Button
            label={t.picker.use.once}
            size="tall"
            wide
            onPress={() => asked && answer(asked.id)}
          />
          <Button
            label={t.picker.use.always}
            variant="tint"
            size="tall"
            wide
            onPress={() => asked && answer(asked.id, 'always')}
          />
          <Button
            label={t.picker.use.other}
            variant="mist"
            size="tall"
            wide
            onPress={() => setAsked(null)}
          />
        </View>
      </Sheet>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  search: { paddingHorizontal: 8, paddingBottom: 8 },
  list: { paddingHorizontal: 8, paddingBottom: 16 },
  foot: { padding: 8 },
  sheet: { gap: 8, padding: 8 },
});

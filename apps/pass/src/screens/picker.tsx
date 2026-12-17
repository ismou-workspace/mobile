import {
  Button,
  ChoiceSheet,
  EmptyState,
  LetterMark,
  ListRow,
  Loading,
  notify,
  SearchBar,
  Text,
  useColors,
} from '@ismou-workspace/mobile-ui';
import { Stack, useRouter } from 'expo-router';
import { PlusIcon } from 'phosphor-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { callerLabel } from '../domain/linking';
import { type Candidate, candidatesFor } from '../domain/picker';
import { useMessages } from '../translations';
import { type PendingFlow, type PickResult, vault } from '../vault/bridge';
import { useVaultItems } from '../vault/use-vault';
import { useVault } from '../vault/vault-gate';

/**
 * The picker the system opened: the items that serve its caller, for the request. The person picks
 * one, then "just this time" or "always" (only where the caller isn't linked yet); the result goes
 * back to the system. A save of a login offers a new one first.
 */
export function PickerScreen() {
  const colors = useColors();
  const t = useMessages();
  const router = useRouter();
  const { status } = useVault();
  const { items } = useVaultItems(status?.state === 'unlocked');
  const [flow, setFlow] = useState<PendingFlow | 'loading'>('loading');
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<Candidate | null>(null);

  const readFlow = useCallback(() => {
    vault
      .pendingFlow()
      .then((next) => setFlow(next))
      .catch(() => setFlow(null));
  }, []);

  useEffect(() => {
    readFlow();
    const pending = vault.onFlowPending(readFlow);
    return () => pending.remove();
  }, [readFlow]);

  const pick = flow !== 'loading' && flow?.kind === 'pick' ? flow.pick : null;
  const candidates = useMemo(
    () => (pick && items ? candidatesFor(items, pick, query) : []),
    [items, pick, query],
  );

  const complete = async (result: PickResult) => {
    setChosen(null);
    try {
      await vault.completePick(result);
      router.navigate('/');
    } catch {
      notify(t.item.actionFailed);
    }
  };

  const title = pick
    ? pick.kind === 'passkey'
      ? t.picker.passkeyFor(callerLabel(pick.caller))
      : t.picker.forCaller(callerLabel(pick.caller))
    : t.picker.title;

  if (flow === 'loading' || (pick && items === null)) {
    return (
      <>
        <Stack.Screen options={{ title: t.picker.title }} />
        <Loading label={t.picker.title} />
      </>
    );
  }
  if (!pick) {
    return (
      <>
        <Stack.Screen options={{ title: t.picker.title }} />
        <EmptyState title={t.picker.closed} />
      </>
    );
  }

  return (
    <KeyboardAwareScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.page}
      keyboardShouldPersistTaps="handled"
      bottomOffset={24}
    >
      <Stack.Screen options={{ title: t.picker.title }} />
      <Text style={[styles.caller, { color: colors.muted }]}>{title}</Text>
      <SearchBar
        value={query}
        onChangeText={setQuery}
        placeholder={t.picker.search}
        clearLabel={t.items.clearSearch}
      />
      {pick.purpose === 'save-login' ? (
        <ListRow
          title={t.picker.newItem}
          description={t.picker.newItemDescription}
          icon={PlusIcon}
          chevron
          onPress={() =>
            router.push({ pathname: '/item/form', params: { kind: 'login', forPick: '1' } })
          }
        />
      ) : null}
      {candidates.length === 0 ? (
        <EmptyState title={t.picker.nothing} />
      ) : (
        candidates.map((candidate) => (
          <ListRow
            key={candidate.id}
            title={candidate.title}
            description={candidate.subtitle}
            leading={<LetterMark title={candidate.title} size={40} />}
            chevron
            onPress={() => setChosen(candidate)}
          />
        ))
      )}
      <Button
        label={t.picker.cancel}
        tone="secondary"
        onPress={() => void complete({ cancelled: true })}
      />

      <ChoiceSheet
        visible={chosen !== null}
        title={chosen ? t.picker.use(chosen.title) : ''}
        options={
          chosen
            ? [
                {
                  label: t.picker.justThisTime,
                  tone: 'primary',
                  onPress: () => void complete({ itemId: chosen.id, link: 'once' }),
                },
                ...(chosen.canLinkAlways
                  ? [
                      {
                        label: t.picker.always,
                        description: t.picker.alwaysDescription,
                        onPress: () => void complete({ itemId: chosen.id, link: 'always' }),
                      },
                    ]
                  : []),
                { label: t.picker.cancel, onPress: () => void complete({ cancelled: true }) },
              ]
            : []
        }
        onClose={() => setChosen(null)}
      />
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 12 },
  caller: { fontSize: 14 },
});

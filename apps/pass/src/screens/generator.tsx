import {
  Button,
  Empty,
  GroupTitle,
  PageHead,
  SecretRow,
  useToast,
} from '@ismou-workspace/mobile-ui';
import { useLocale } from '@ismou-workspace/translations/react';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { handOver } from '../domain/handoff';
import { useMessages } from '../translations';
import { useVaultData } from '../vault/data';
import { useActions } from '../vault/use-actions';
import { VaultFrame } from './frame';
import { GeneratorPanel } from './generator-panel';

/** The generator and the last passwords copied or filled in. */
export function GeneratorScreen() {
  const t = useMessages();
  const locale = useLocale();
  const router = useRouter();
  const toast = useToast();
  const actions = useActions();
  const { settings, items, saveSettings } = useVaultData();
  const history = settings.generatorHistory;

  const clear = () => {
    const former = history;
    void saveSettings((current) => ({ ...current, generatorHistory: [] })).then(
      () =>
        toast({
          message: t.generator.cleared,
          undo: () => saveSettings((current) => ({ ...current, generatorHistory: former })),
        }),
      () => toast({ message: t.actions.failed }),
    );
  };

  return (
    <VaultFrame head={<PageHead title={t.generator.title} onBack={() => router.back()} />}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {items === null ? null : (
          <GeneratorPanel
            onSaveAsLogin={(password) => {
              handOver(password);
              router.push({ pathname: '/item/form', params: { type: 'login' } });
            }}
          />
        )}
        <GroupTitle>{t.generator.recent}</GroupTitle>
        {history.length ? (
          <>
            {history.map((entry) => (
              <SecretRow
                key={entry.createdAt + entry.password}
                label={`${entry.site || t.generator.noSite} · ${new Date(
                  entry.createdAt,
                ).toLocaleDateString(locale)}`}
                value={entry.password}
                onCopy={() => void actions.copy(entry.password)}
              />
            ))}
            <Button label={t.generator.clear} variant="mist" onPress={clear} />
          </>
        ) : (
          <Empty title={t.generator.recentEmpty} />
        )}
      </ScrollView>
    </VaultFrame>
  );
}

const styles = StyleSheet.create({ content: { paddingHorizontal: 8, paddingBottom: 24, gap: 8 } });

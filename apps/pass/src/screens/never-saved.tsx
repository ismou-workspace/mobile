import { Button, Empty, PageHead, Row, Skeleton, useToast } from '@ismou-workspace/mobile-ui';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { saveAgainOn } from '../domain/never-save';
import { useMessages } from '../translations';
import { useVaultData } from '../vault/data';
import { VaultFrame } from './frame';

/** The sites and apps Pass doesn't offer to save on, each to be offered again. */
export function NeverSavedScreen() {
  const t = useMessages();
  const router = useRouter();
  const toast = useToast();
  const { items, settings, saveSettings } = useVaultData();
  const entries = [
    ...settings.neverSave.map((site) => ({ name: site, entry: { site } })),
    ...settings.neverSaveApps.map((app) => ({ name: app, entry: { app } })),
  ];

  const remove = (entry: { site: string } | { app: string }) => {
    const before = { neverSave: settings.neverSave, neverSaveApps: settings.neverSaveApps };
    const failed = () => toast({ message: t.actions.failed });
    void saveSettings((current) => saveAgainOn(current, entry))
      .then(() =>
        toast({
          message: t.neverSaved.removed,
          undo: () => saveSettings((current) => ({ ...current, ...before })).catch(failed),
        }),
      )
      .catch(failed);
  };

  return (
    <VaultFrame
      head={
        <PageHead
          title={t.neverSaved.title}
          sentence={t.neverSaved.text}
          onBack={() => router.back()}
        />
      }
    >
      <ScrollView contentContainerStyle={styles.content}>
        {items === null ? (
          <Skeleton />
        ) : entries.length ? (
          entries.map(({ name, entry }) => (
            <Row
              key={name}
              title={name}
              end={
                <Button
                  label={t.neverSaved.remove}
                  variant="mist"
                  size="small"
                  onPress={() => remove(entry)}
                />
              }
            />
          ))
        ) : (
          <Empty title={t.neverSaved.empty} />
        )}
      </ScrollView>
    </VaultFrame>
  );
}

const styles = StyleSheet.create({ content: { paddingHorizontal: 8, paddingBottom: 16 } });

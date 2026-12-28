import { Empty, GroupTitle, Notice, Skeleton, Summary, useToast } from '@ismou-workspace/mobile-ui';
import { type DecryptedItem, type Health, healthOf } from '@ismou-workspace/pass-contracts/items';
import { useLocale } from '@ismou-workspace/translations/react';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { checkBreaches } from '../domain/health';
import { useMessages } from '../translations';
import { useVaultData } from '../vault/data';
import { digest } from '../vault/digest';
import { VaultFrame } from './frame';
import { ItemRows } from './item-rows';

/** What is wrong with the saved passwords. The breach check runs on a press, and its result is the account's. */
export function HealthScreen() {
  const t = useMessages();
  const locale = useLocale();
  const toast = useToast();
  const { items, settings, saveSettings } = useVaultData();
  const [health, setHealth] = useState<Health>();
  const [checking, setChecking] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!items) return;
    let current = true;
    void healthOf(items, settings, digest).then((next) => {
      if (current) setHealth(next);
    });
    return () => {
      current = false;
    };
  }, [items, settings]);

  const check = async () => {
    if (!items || checking) return;
    setChecking(true);
    setFailed(false);
    try {
      const result = await checkBreaches(items, digest);
      await saveSettings((current) => ({ ...current, health: result }));
      toast({
        message: result.breached.length ? t.health.found(result.breached.length) : t.health.clean,
      });
    } catch {
      setFailed(true);
    } finally {
      setChecking(false);
    }
  };

  const checkedAt = settings.health?.checkedAt;

  return (
    <VaultFrame place="health">
      <ScrollView contentContainerStyle={styles.content}>
        {!health ? (
          <Skeleton />
        ) : health.total === 0 ? (
          <Empty title={t.health.none.title} text={t.health.none.text} />
        ) : (
          <>
            <Summary
              value={Math.round((health.strong / health.total) * 100)}
              title={t.health.title(health.strong, health.total)}
              detail={`${
                checkedAt
                  ? t.health.checked(new Date(checkedAt).toLocaleDateString(locale))
                  : t.health.never
              } ${t.health.text}`}
              action={{
                label: checking ? t.health.checking : t.health.check,
                onPress: () => void check(),
              }}
            />
            {failed ? (
              <Notice
                tone="coral"
                title={t.health.failed.title}
                text={t.health.failed.text}
                action={{ label: t.health.failed.retry, onPress: () => void check() }}
              />
            ) : null}
            <Groups health={health} checked={checkedAt !== undefined} />
          </>
        )}
      </ScrollView>
    </VaultFrame>
  );
}

function Groups({ health, checked }: { health: Health; checked: boolean }) {
  const t = useMessages().health;
  const counts = new Map(health.breached.map(({ item, count }) => [item.id, count]));
  if (!health.breached.length && !health.reused.length && !health.weak.length) {
    return (
      <Empty title={t.allGood.title} text={checked ? t.allGood.checked : t.allGood.unchecked} />
    );
  }
  return (
    <>
      {health.breached.length ? (
        <>
          <GroupTitle>{t.breached}</GroupTitle>
          <ItemRows
            items={health.breached.map(({ item }) => item)}
            detail={(item: DecryptedItem) => t.seen(counts.get(item.id) ?? 0)}
          />
        </>
      ) : null}
      {health.reused.map((group) => (
        <View key={group[0]?.id}>
          <GroupTitle>{t.reused(group.length)}</GroupTitle>
          <ItemRows items={group} />
        </View>
      ))}
      {health.weak.length ? (
        <>
          <GroupTitle>{t.weak}</GroupTitle>
          <ItemRows items={health.weak.map(({ item }) => item)} />
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({ content: { paddingHorizontal: 8, paddingBottom: 16, gap: 8 } });

import { useAppSession } from '@ismou-workspace/app-client';
import { Button, Text, useColors } from '@ismou-workspace/mobile-ui';
import { type Href, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { ArtemisMark } from '@/brand/artemis-mark';
import { useMessages } from '@/translations';

/**
 * Before the first message: Artemis's mascot, what to ask, and, when Artemis can't answer, why, and
 * the way to its settings for administrators.
 */
export function ChatIntro({ canSend }: { canSend: boolean }) {
  const colors = useColors();
  const t = useMessages();
  const router = useRouter();
  const { administrator } = useAppSession();

  return (
    <View style={styles.intro}>
      <ArtemisMark size={72} />
      {canSend ? (
        <>
          <Text style={styles.title}>{t.thread.emptyTitle}</Text>
          <Text style={[styles.body, { color: colors.muted }]}>{t.thread.emptyBody}</Text>
        </>
      ) : (
        <>
          <Text style={[styles.body, { color: colors.muted }]}>
            {administrator ? t.chat.intro.unavailableForAdministrators : t.chat.intro.unavailable}
          </Text>
          {administrator ? (
            <View style={styles.setUp}>
              <Button
                label={t.chat.intro.setUp}
                tone="secondary"
                onPress={() => router.push('/settings/admin' as Href)}
              />
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  title: { fontSize: 20, fontWeight: '600', textAlign: 'center' },
  body: { fontSize: 15, textAlign: 'center', maxWidth: 320 },
  setUp: { alignSelf: 'stretch', marginTop: 8 },
});

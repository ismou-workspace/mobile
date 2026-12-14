import {
  KEEP_ALIVE_INTERVAL_MS,
  TEMPORARY_MODES,
  type TemporaryMode,
} from '@ismou-workspace/artemis-contracts';
import { keepConversationAlive } from '@ismou-workspace/artemis-contracts/client';
import { ActionSheet, ActionSheetOption, Text, useColors } from '@ismou-workspace/mobile-ui';
import { DetectiveIcon, UserIcon, UserMinusIcon } from 'phosphor-react-native';
import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import { useMessages } from '@/translations';

const MODE_ICONS = { personalized: UserIcon, unpersonalized: UserMinusIcon } as const;

/**
 * The new conversation's temporary switch, on the right of its top bar. Off, a tap opens a sheet
 * to pick how (personalized or not), which turns it on; on, a tap turns it off.
 */
export function TemporaryChatButton({
  mode,
  onModeChange,
}: {
  mode: TemporaryMode | undefined;
  onModeChange: (mode: TemporaryMode | undefined) => void;
}) {
  const colors = useColors();
  const t = useMessages().chat.temporary;
  const [picking, setPicking] = useState(false);
  const on = mode !== undefined;
  return (
    <>
      <Pressable
        onPress={() => (on ? onModeChange(undefined) : setPicking(true))}
        accessibilityRole="switch"
        accessibilityLabel={t.title}
        accessibilityState={{ checked: on }}
        hitSlop={8}
        style={[styles.button, on && { backgroundColor: colors.surfaceStrong }]}
      >
        <DetectiveIcon size={22} color={colors.text} weight={on ? 'fill' : 'regular'} />
      </Pressable>
      <ActionSheet visible={picking} onClose={() => setPicking(false)}>
        <Text style={[styles.sheetTitle, { color: colors.muted }]}>{t.title}</Text>
        {TEMPORARY_MODES.map((value) => (
          <ActionSheetOption
            key={value}
            label={`${t.modes[value]} · ${t.hints[value]}`}
            icon={MODE_ICONS[value]}
            onPress={() => {
              setPicking(false);
              onModeChange(value);
            }}
          />
        ))}
      </ActionSheet>
    </>
  );
}

/** The top bar's title of a temporary conversation, never named, and its mode when not personalized. */
export function TemporaryChatTitle({ mode }: { mode: TemporaryMode }) {
  const colors = useColors();
  const t = useMessages().chat.temporary;
  return (
    <View style={styles.titleRow}>
      <DetectiveIcon size={20} color={colors.muted} />
      <Text numberOfLines={1} style={styles.title}>
        {t.title}
      </Text>
      {mode === 'unpersonalized' ? (
        <View style={[styles.badge, { borderColor: colors.border }]}>
          <Text numberOfLines={1} style={[styles.badgeText, { color: colors.muted }]}>
            {t.notPersonalized}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** What becomes of a temporary conversation: under the mascot, then under the messages. */
export function TemporaryChatNotice({ mode }: { mode: TemporaryMode }) {
  const colors = useColors();
  const t = useMessages().chat.temporary;
  return (
    <Text style={[styles.notice, { color: colors.muted }]}>
      {mode === 'unpersonalized' ? `${t.notice} ${t.anonymous}` : t.notice}
    </Text>
  );
}

/**
 * Keeps a temporary conversation while its screen shows it: Artemis deletes one an hour after the
 * last client keeping it said so. Again each time the app comes back in front (its timers stop
 * behind). Silent when it fails: the next beat tries again.
 */
export function useKeepAlive(conversationId: string | undefined, temporary: boolean) {
  useEffect(() => {
    if (!conversationId || !temporary) return;
    const beat = () => {
      keepConversationAlive(conversationId).catch(() => undefined);
    };
    beat();
    const timer = setInterval(beat, KEEP_ALIVE_INTERVAL_MS);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') beat();
    });
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, [conversationId, temporary]);
}

const styles = StyleSheet.create({
  button: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  sheetTitle: { fontSize: 13, fontWeight: '600', paddingHorizontal: 24, paddingBottom: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%' },
  title: { fontSize: 22, fontWeight: '500', flexShrink: 1 },
  badge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingVertical: 3,
    paddingHorizontal: 8,
    flexShrink: 0,
  },
  badgeText: { fontSize: 12, fontWeight: '600' },
  notice: { fontSize: 14, textAlign: 'center', alignSelf: 'center', maxWidth: 320, marginTop: 8 },
});

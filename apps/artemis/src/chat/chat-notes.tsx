import { type Conversation, LONG_PROMPT_TOKENS } from '@ismou-workspace/artemis-contracts';
import { Text, useColors } from '@ismou-workspace/mobile-ui';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { InfoIcon, XIcon } from 'phosphor-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useMessages } from '@/translations';
import { TemporaryChatNotice } from './temporary-chat';

/** Where the phone remembers that the person dismissed the note for a conversation. */
const dismissedKey = (conversationId: string) => `artemis.long-conversation-note.${conversationId}`;

/**
 * Says, discreetly, that the conversation grew long enough to cost more: the prompt of its latest
 * answer passed `LONG_PROMPT_TOKENS`. Dismissed for the conversation.
 */
function LongConversationNote({ conversation }: { conversation: Conversation }) {
  const colors = useColors();
  const t = useMessages();
  // Hidden until the phone says whether it was dismissed: it never flashes.
  const [dismissed, setDismissed] = useState(true);
  useEffect(() => {
    let current = true;
    void AsyncStorage.getItem(dismissedKey(conversation.id)).then(
      (found) => {
        if (current) setDismissed(found !== null);
      },
      // Storage refused: the note shows until dismissed again.
      () => {
        if (current) setDismissed(false);
      },
    );
    return () => {
      current = false;
    };
  }, [conversation.id]);
  const latest = conversation.messages.findLast((message) => message.role === 'assistant');
  const promptTokens = latest?.metadata?.promptTokens ?? null;
  if (dismissed || promptTokens === null || promptTokens <= LONG_PROMPT_TOKENS) return null;
  return (
    <View style={[styles.note, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <InfoIcon size={16} color={colors.muted} />
      <Text style={[styles.text, { color: colors.muted }]}>{t.chat.longConversation}</Text>
      <Pressable
        onPress={() => {
          setDismissed(true);
          void AsyncStorage.setItem(dismissedKey(conversation.id), '1').catch(() => {});
        }}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={t.thread.dismiss}
      >
        <XIcon size={16} color={colors.muted} />
      </Pressable>
    </View>
  );
}

/** Under the messages: that a temporary conversation won't stay, that a long one costs more. */
export function ChatNotes({ conversation }: { conversation: Conversation }) {
  return (
    <>
      {conversation.temporary ? <TemporaryChatNotice mode={conversation.temporary} /> : null}
      <LongConversationNote conversation={conversation} />
    </>
  );
}

const styles = StyleSheet.create({
  note: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    padding: 12,
  },
  text: { flex: 1, fontSize: 13 },
});

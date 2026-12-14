import type { Conversation } from '@ismou-workspace/artemis-contracts';
import { useSelectBranch } from '@ismou-workspace/artemis-contracts/client';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

/** How long a message opened from the search stays marked. */
const MESSAGE_FOCUS_MS = 2000;

/**
 * The message the conversation was opened at (`?message=`, from the search): shown (its version,
 * when another was shown and nothing is being written), brought into view and marked a moment.
 * The parameter goes once read. Returns the message marked, if one is.
 */
export function useMessageFocus(conversation: Conversation | undefined, running: boolean) {
  const { message: wanted } = useLocalSearchParams<{ message?: string }>();
  const router = useRouter();
  const selectBranch = useSelectBranch();
  const triedBranch = useRef<string>(undefined);
  const [focused, setFocused] = useState<string>();

  useEffect(() => {
    if (!wanted || !conversation) return;
    const forget = () => router.setParams({ message: undefined });
    if (conversation.messages.some((message) => message.id === wanted)) {
      setFocused(wanted);
      forget();
      return;
    }
    if (selectBranch.isPending) return;
    // On another version: show it, or else the conversation as it is.
    if (triedBranch.current === wanted || running) {
      forget();
      return;
    }
    triedBranch.current = wanted;
    selectBranch.mutate(
      { conversationId: conversation.id, messageId: wanted },
      { onError: forget },
    );
  }, [wanted, conversation, running, selectBranch, router]);

  useEffect(() => {
    if (!focused) return;
    const done = setTimeout(() => setFocused(undefined), MESSAGE_FOCUS_MS);
    return () => clearTimeout(done);
  }, [focused]);

  return focused;
}

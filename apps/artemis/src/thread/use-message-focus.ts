import type { Conversation } from '@ismou-workspace/artemis-contracts';
import { useSelectBranch } from '@ismou-workspace/artemis-contracts/client';
import { useEffect, useRef, useState } from 'react';

/** How long a message opened from the search stays marked. */
const MESSAGE_FOCUS_MS = 2000;

/**
 * The message the conversation was opened at (from the search): shown (its version, when another
 * was shown and nothing is being written), brought into view and marked a moment. Each message is
 * handled once. Returns the message marked, if one is.
 */
export function useMessageFocus(
  conversation: Conversation | undefined,
  running: boolean,
  wanted: string | undefined,
) {
  const selectBranch = useSelectBranch();
  const triedBranch = useRef<string>(undefined);
  const handled = useRef<string>(undefined);
  const [focused, setFocused] = useState<string>();

  useEffect(() => {
    if (!wanted || !conversation || handled.current === wanted) return;
    if (conversation.messages.some((message) => message.id === wanted)) {
      handled.current = wanted;
      setFocused(wanted);
      return;
    }
    if (selectBranch.isPending) return;
    // On another version: show it, or else the conversation as it is.
    if (triedBranch.current === wanted || running) {
      handled.current = wanted;
      return;
    }
    triedBranch.current = wanted;
    selectBranch.mutate(
      { conversationId: conversation.id, messageId: wanted },
      { onError: () => (handled.current = wanted) },
    );
  }, [wanted, conversation, running, selectBranch]);

  useEffect(() => {
    if (!focused) return;
    const done = setTimeout(() => setFocused(undefined), MESSAGE_FOCUS_MS);
    return () => clearTimeout(done);
  }, [focused]);

  return focused;
}

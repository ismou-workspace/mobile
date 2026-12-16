import type { Conversation } from '@ismou-workspace/artemis-contracts';
import { isRunning, useTurn } from '@ismou-workspace/artemis-contracts/client';
import { useMessages } from '@/translations';
import { currentStepLabel } from './current-step';

/**
 * The line under a conversation's title while its answer is written: what the assistant is doing
 * now. None while nothing runs. Reads the same answer the chat shows (its stream is shared).
 */
export function useStatusLine(
  conversationId: string | undefined,
  conversation: Conversation | undefined,
): string | undefined {
  const t = useMessages().chat.status;
  const kept = conversation?.messages ?? [];
  const { running, answer } = useTurn(conversationId, isRunning(kept.at(-1)));
  return running ? currentStepLabel(answer?.parts ?? [], t) : undefined;
}

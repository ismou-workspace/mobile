import { useConversations } from '@ismou-workspace/artemis-contracts/client';

/** Whether the main chat is writing its answer, as the account's list of conversations says. */
export function useMainRunning(): boolean {
  const conversations = useConversations();
  return conversations.data?.find((conversation) => conversation.isMain)?.running ?? false;
}

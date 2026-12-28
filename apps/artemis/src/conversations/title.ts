import type { ConversationSummary } from '@ismou-workspace/artemis-contracts';

/** A conversation's name: its title, or "New conversation" until she gives it one. */
export const titleOf = (
  conversation: Pick<ConversationSummary, 'title'> | undefined,
  untitled: string,
) => conversation?.title ?? untitled;

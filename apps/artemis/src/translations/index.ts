import { ARTEMIS_CLIENT_MESSAGES } from '@ismou-workspace/artemis-contracts/client';
import { createMessagesHook, useLocale } from '@ismou-workspace/translations/react';
import { en } from './en';
import { fr } from './fr';

/** Artemis's texts, merged over the shared ones, in the account's language. */
export const useMessages = createMessagesHook({ en, fr });

/** The words Artemis's client functions give, in the account's language. */
export function useClientMessages() {
  return ARTEMIS_CLIENT_MESSAGES[useLocale().startsWith('fr') ? 'fr' : 'en'];
}

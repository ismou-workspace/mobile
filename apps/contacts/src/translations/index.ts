import { createMessagesHook } from '@ismou-workspace/translations/react';
import { en } from './en';
import { fr } from './fr';

/** Contacts's texts, merged over the shared ones, in the account's language. */
export const useMessages = createMessagesHook({ en, fr });

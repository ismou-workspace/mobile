import { createMessagesHook } from '@ismou-workspace/translations/react';
import { en } from './en';
import { fr } from './fr';

/** The Ismou app's texts, merged over the shared ones, in the phone's language. */
export const useMessages = createMessagesHook({ en, fr });

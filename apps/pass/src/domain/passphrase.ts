import type { PassphraseLanguage } from '@ismou-workspace/pass-contracts/items';

/** The words a passphrase is drawn from, by default the phone's language. */
export const languageOf = (locale: string): PassphraseLanguage =>
  locale.startsWith('fr') ? 'fr' : 'en';

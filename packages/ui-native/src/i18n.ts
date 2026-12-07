/** The device's language, when the apps speak it: French or English. */
export const locale: 'en' | 'fr' = Intl.DateTimeFormat().resolvedOptions().locale.startsWith('fr')
  ? 'fr'
  : 'en';

const en = {
  back: 'Back',
  menu: 'Menu',
  close: 'Close',
  cancel: 'Cancel',
  tryAgain: 'Try again',
  credit: 'by Ismou',
  signIn: {
    title: 'Sign in to Ismou',
    description:
      'One account for every Ismou app on this phone: signing in here signs them all in.',
    server: 'Address of your Ismou',
    submit: 'Continue',
    footnote: 'Your browser opens your Ismou’s sign-in page, then brings you back.',
  },
  account: {
    title: 'Account',
    server: 'Ismou',
    thisPhone: 'On this phone',
    sharedTitle: 'Drive, Calendar, Contacts and Artemis',
    sharedDescription: 'They share this account: signing out here signs them all out.',
    signOut: 'Sign out',
    signOutTitle: 'Sign out of Ismou?',
    signOutDescription:
      'Every Ismou app will be signed out, and what they synced removed from this phone.',
  },
  chat: {
    copy: 'Copy',
    copied: 'Copied',
    send: 'Send',
    stop: 'Stop',
    attach: 'Attach files',
    remove: (name: string) => `Remove ${name}`,
    dictate: 'Dictate',
    dictationCancel: 'Cancel the dictation',
    dictationWrite: 'Write what I said',
    dictationSend: 'Send what I said',
    transcribing: 'Writing it down…',
    microphoneRefused: 'The microphone isn’t allowed: allow it in Android’s settings.',
    previousVersion: 'Previous version',
    nextVersion: 'Next version',
    version: (index: number, count: number) => `${index} / ${count}`,
  },
  bridge: {
    accessTitle: 'Access needed',
    allow: 'Allow access',
    syncNow: 'Sync now',
    syncing: 'Syncing…',
    upToDate: 'Up to date',
    neverSynced: 'Not synced yet',
    failedTitle: 'The last sync failed',
    lastSync: (when: string) => `Last sync ${when}`,
    onThisPhone: 'On this phone',
    goodToKnow: 'Good to know',
    noApp: 'No app on this phone opens it.',
  },
  failed: 'Something went wrong',
};

export type Messages = typeof en;

const fr: Messages = {
  back: 'Retour',
  menu: 'Menu',
  close: 'Fermer',
  cancel: 'Annuler',
  tryAgain: 'Réessayer',
  credit: 'par Ismou',
  signIn: {
    title: 'Se connecter à Ismou',
    description:
      'Un seul compte pour toutes les applications Ismou de ce téléphone : se connecter ici les connecte toutes.',
    server: 'Adresse de votre Ismou',
    submit: 'Continuer',
    footnote: 'Votre navigateur ouvre la page de connexion de votre Ismou, puis vous ramène ici.',
  },
  account: {
    title: 'Compte',
    server: 'Ismou',
    thisPhone: 'Sur ce téléphone',
    sharedTitle: 'Drive, Agenda, Contacts et Artemis',
    sharedDescription: 'Ils partagent ce compte : se déconnecter ici les déconnecte tous.',
    signOut: 'Se déconnecter',
    signOutTitle: 'Se déconnecter d’Ismou ?',
    signOutDescription:
      'Toutes les applications Ismou seront déconnectées, et ce qu’elles ont synchronisé retiré de ce téléphone.',
  },
  chat: {
    copy: 'Copier',
    copied: 'Copié',
    send: 'Envoyer',
    stop: 'Arrêter',
    attach: 'Joindre des fichiers',
    remove: (name: string) => `Retirer ${name}`,
    dictate: 'Dicter',
    dictationCancel: 'Annuler la dictée',
    dictationWrite: 'Écrire ce que j’ai dit',
    dictationSend: 'Envoyer ce que j’ai dit',
    transcribing: 'Transcription…',
    microphoneRefused: 'Le micro n’est pas autorisé : autorisez-le dans les réglages d’Android.',
    previousVersion: 'Version précédente',
    nextVersion: 'Version suivante',
    version: (index: number, count: number) => `${index} / ${count}`,
  },
  bridge: {
    accessTitle: 'Accès nécessaire',
    allow: 'Autoriser l’accès',
    syncNow: 'Synchroniser',
    syncing: 'Synchronisation…',
    upToDate: 'À jour',
    neverSynced: 'Pas encore synchronisé',
    failedTitle: 'La dernière synchronisation a échoué',
    lastSync: (when: string) => `Dernière synchronisation ${when}`,
    onThisPhone: 'Sur ce téléphone',
    goodToKnow: 'Bon à savoir',
    noApp: 'Aucune application de ce téléphone ne l’ouvre.',
  },
  failed: 'Une erreur est survenue',
};

export const messages: Messages = locale === 'fr' ? fr : en;

/** A date and time as the device's language writes it. */
export function formatDateTime(milliseconds: number): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(milliseconds),
  );
}

/** How long ago, in words ("5 minutes ago", "yesterday"); the date past a week. */
export function formatRelative(milliseconds: number): string {
  const seconds = Math.round((milliseconds - Date.now()) / 1000);
  const words = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ['second', 60],
    ['minute', 60],
    ['hour', 24],
    ['day', 7],
  ];
  let value = seconds;
  for (const [unit, size] of steps) {
    if (Math.abs(value) < size)
      return unit === 'second' ? words.format(0, 'minute') : words.format(value, unit);
    value = Math.round(value / size);
  }
  return formatDateTime(milliseconds);
}

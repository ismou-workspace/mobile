/** The device's language, when the apps speak it: French or English. */
export const locale: 'en' | 'fr' = Intl.DateTimeFormat().resolvedOptions().locale.startsWith('fr')
  ? 'fr'
  : 'en';

const en = {
  signIn: {
    title: 'Sign in to Ismou',
    description:
      'One account for Drive, Calendar and Contacts: signing in here signs in all three.',
    server: 'Address of your Ismou',
    submit: 'Sign in',
  },
  account: {
    signOut: 'Sign out',
    signOutTitle: 'Sign out of Ismou?',
    signOutDescription:
      'Drive, Calendar and Contacts will be signed out, and what they synced removed from this phone.',
    cancel: 'Cancel',
  },
  bridge: {
    permissionsTitle: 'Access needed',
    allow: 'Allow access',
    syncNow: 'Sync now',
    syncing: 'Syncing…',
    neverSynced: 'Not synced yet',
    lastSync: (when: string) => `Last sync: ${when}`,
    lastError: (error: string) => `Last sync failed: ${error}`,
  },
  failed: 'Something went wrong',
};

type Messages = typeof en;

const fr: Messages = {
  signIn: {
    title: 'Se connecter à Ismou',
    description:
      'Un seul compte pour Drive, Agenda et Contacts : se connecter ici les connecte tous les trois.',
    server: 'Adresse de votre Ismou',
    submit: 'Se connecter',
  },
  account: {
    signOut: 'Se déconnecter',
    signOutTitle: 'Se déconnecter d’Ismou ?',
    signOutDescription:
      'Drive, Agenda et Contacts seront déconnectés, et ce qu’ils ont synchronisé retiré de ce téléphone.',
    cancel: 'Annuler',
  },
  bridge: {
    permissionsTitle: 'Accès nécessaire',
    allow: 'Autoriser l’accès',
    syncNow: 'Synchroniser',
    syncing: 'Synchronisation…',
    neverSynced: 'Pas encore synchronisé',
    lastSync: (when: string) => `Dernière synchronisation : ${when}`,
    lastError: (error: string) => `La dernière synchronisation a échoué : ${error}`,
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

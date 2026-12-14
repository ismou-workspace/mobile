import type { en } from './en';

/** Contacts's Android texts, in French. Same keys as `en`. */
export const fr: typeof en = {
  contacts: {
    title: 'Contacts',
    account: (name: string) => `Connecté en tant que ${name}`,
    syncTitle: 'Synchroniser avec Ismou',
    syncDescription:
      'Vos contacts Ismou sont tenus à jour dans les contacts du téléphone, dans les deux sens.',
    syncNow: 'Synchroniser maintenant',
    syncing: 'Synchronisation…',
    neverSynced: 'Pas encore synchronisé',
    lastSync: (when: string) => `Dernière synchronisation : ${when}`,
    count: (count: number) => (count === 1 ? '1 contact' : `${count} contacts`),
    failedTitle: 'La dernière synchronisation a échoué',
    failed: (reason: string) => reason,
    manageAccount: 'Ouvrir Ismou',
    permissionTitle: 'Contacts a besoin d’accéder aux contacts du téléphone',
    permissionDenied:
      'Autorisez Contacts à lire et modifier les contacts du téléphone pour les synchroniser.',
    openSettings: 'Ouvrir les réglages',
    actionFailed: 'Ismou n’a pas pu le faire. Réessayez.',
    loadFailed: 'L’état de la synchronisation est illisible.',
  },
  error: {
    title: 'Un problème est survenu',
    description: 'Contacts a rencontré un problème. Réessayez.',
    retry: 'Réessayer',
  },
};

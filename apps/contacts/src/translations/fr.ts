import type { en } from './en';

/** Contacts's Android texts, in French. Same keys as `en`. */
export const fr: typeof en = {
  contacts: {
    title: 'Contacts',
    welcome: 'Gardez vos contacts avec vous',
    signInHint:
      'Connectez-vous avec votre compte Ismou. Vos contacts apparaissent alors dans les contacts du téléphone, et les modifications faites là-bas retournent dans Ismou.',
    signIn: 'Se connecter',
    signInAgain: 'Se reconnecter',
    account: (name: string) => `Connecté en tant que ${name}`,
    syncTitle: 'Synchroniser avec Ismou',
    syncDescription:
      'Vos contacts Ismou sont tenus à jour dans les contacts du téléphone, dans les deux sens.',
    syncNow: 'Synchroniser maintenant',
    syncing: 'Synchronisation…',
    neverSynced: 'Pas encore synchronisé',
    lastSync: (when: string) => `Dernière synchronisation : ${when}`,
    count: (count: number) => (count === 1 ? '1 contact' : `${count} contacts`),
    failed: (reason: string) => `La dernière synchronisation a échoué : ${reason}`,
    permissionDenied:
      'Autorisez Contacts à lire et modifier les contacts du téléphone pour les synchroniser.',
    actionFailed: 'Ismou n’a pas pu le faire. Réessayez.',
  },
};

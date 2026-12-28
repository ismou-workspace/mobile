import type { en } from './en';

/** Contacts's Android texts, in French. Same keys as `en`. */
export const fr: typeof en = {
  contacts: {
    title: 'Contacts',
    apps: 'Applications Ismou',
    sync: 'Synchroniser les contacts avec ce téléphone',
    syncDetail: 'Voyez qui appelle et retrouvez tout le monde dans les apps du téléphone',
    bothWays: 'Les changements vont dans les deux sens, toutes les 15 minutes.',
    lastSync: 'Dernière synchronisation',
    lastSyncDetail: (when: string, count: number) =>
      `${when}, ${count === 1 ? '1 contact' : `${count} contacts`}`,
    never: 'Pas encore synchronisés',
    syncing: 'Synchronisation…',
    syncNow: 'Synchroniser maintenant',
    done: (count: number) =>
      count === 1 ? '1 contact, tout est à jour' : `${count} contacts, tout est à jour`,
    openPhone: 'Ouvrir les contacts du téléphone',
    openWeb: 'Ouvrir Contacts sur le web',
    blocked: {
      title: 'Android bloque l’accès aux contacts',
      text: 'Autorisez-le dans les réglages du téléphone.',
      action: 'Ouvrir les réglages',
    },
    failed: {
      title: 'La dernière synchronisation a échoué',
      text: (minutes: number) =>
        `Votre serveur Ismou n’a pas répondu. Prochain essai dans ${minutes === 1 ? '1 minute' : `${minutes} minutes`}.`,
      action: 'Réessayer',
    },
    autoSync: {
      title: 'La synchronisation automatique est désactivée sur ce téléphone',
      text: 'Activez-la dans les réglages des comptes d’Android.',
      action: 'Ouvrir les réglages',
    },
    offline: 'Vous êtes hors ligne. Les contacts se synchroniseront à votre retour.',
    removeTitle: 'Retirer ces contacts du téléphone ?',
    removeText: 'Ils restent dans Ismou.',
    remove: 'Retirer',
    actionFailed: 'Ismou n’a pas pu le faire. Réessayez.',
  },
  error: {
    title: 'Un problème est survenu',
    description: 'Contacts a rencontré un problème. Réessayez.',
    retry: 'Réessayer',
  },
};

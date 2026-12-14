import type { en } from './en';

/** The Ismou Android app's texts, in French. Same keys as `en`. */
export const fr: typeof en = {
  ismou: {
    name: 'Ismou',
    apps: {
      'net.ismou.artemis': 'Artemis',
      'net.ismou.contacts': 'Contacts',
      'net.ismou.pass': 'Pass',
    },
  },
  signIn: {
    title: 'Connexion à Ismou',
    description:
      'Saisissez l’adresse de votre Ismou. Une fois connecté, toutes les apps Ismou de ce téléphone le sont aussi.',
    addressLabel: 'Adresse de votre Ismou',
    addressPlaceholder: 'ismou.exemple.fr',
    addressHint: 'L’adresse que vous ouvrez dans votre navigateur.',
    action: 'Se connecter',
    emptyAddress: 'Saisissez l’adresse de votre Ismou.',
    invalidAddress: 'Ce n’est pas une adresse.',
    failed: (reason: string) => `Connexion impossible : ${reason}`,
    failedUnknown: 'Connexion impossible. Vérifiez l’adresse et votre connexion, puis réessayez.',
    returnTo: (app: string) => `Vous retournerez dans ${app} une fois connecté.`,
  },
  account: {
    signedIn: 'Connecté',
    address: 'Ismou',
    signOut: 'Se déconnecter',
    signOutTitle: 'Se déconnecter d’Ismou ?',
    signOutDescription:
      'Toutes les apps Ismou de ce téléphone sont déconnectées, et les contacts ne se synchronisent plus.',
    signOutFailed: 'Déconnexion impossible',
    ended: {
      title: 'Votre connexion a pris fin',
      description: 'Reconnectez-vous pour continuer à utiliser vos apps Ismou.',
      action: 'Se reconnecter',
    },
    asked: {
      title: (app: string) => `${app} vous demande de vous reconnecter`,
      description: 'Ismou renouvelle ainsi ce que l’app a le droit de faire.',
      action: 'Continuer',
    },
    checking: 'Vérification de votre connexion',
    unreachable: 'Impossible de vérifier votre connexion pour le moment. Vérifiez votre réseau.',
    apps: 'Les apps Ismou de ce téléphone sont connectées avec ce compte.',
  },
  error: {
    title: 'Un problème est survenu',
    description: 'Ismou a rencontré un problème. Réessayez.',
    retry: 'Réessayer',
  },
};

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
    title: 'Connectez-vous à votre serveur',
    description: 'Une seule connexion pour toutes les apps Ismou de ce téléphone.',
    addressLabel: 'Adresse du serveur',
    addressPlaceholder: 'ismou.example.org',
    action: 'Continuer',
    busy: 'Un instant…',
    errors: {
      empty: 'Saisissez l’adresse de votre serveur',
      invalid: 'Saisissez une adresse valide',
      none: 'Aucun serveur Ismou à cette adresse',
      silent: 'Ce serveur n’a pas répondu. Vérifiez votre connexion, puis réessayez.',
      insecure:
        'Cette adresse n’est pas sécurisée (https). Votre mot de passe pourrait être lu en chemin.',
      closed: 'Vous n’êtes pas connecté',
      failed: (reason: string) => `Connexion impossible : ${reason}`,
    },
    anyway: 'Continuer quand même',
    again: 'Réessayer',
  },
  account: {
    apps: 'Apps de ce téléphone',
    open: 'Ouvrir',
    absent: 'Non installée',
    get: 'Obtenir',
    group: 'Compte',
    settings: 'Réglages',
    onTheWeb: 'Sur le web',
    signOut: 'Se déconnecter',
    signOutTitle: 'Se déconnecter d’Ismou ?',
    signOutText:
      'Vous serez déconnecté de toutes les apps Ismou de ce téléphone et vos contacts ne seront plus synchronisés.',
    signOutFailed: 'Déconnexion impossible',
    openFailed: 'L’app n’a pas pu s’ouvrir',
    ended: {
      title: 'Votre connexion a pris fin',
      text: 'Reconnectez-vous pour continuer à utiliser vos apps.',
      action: 'Se connecter',
    },
    offline: {
      title: 'Pas de connexion',
      text: 'Impossible de vérifier votre compte pour l’instant. Vos apps marchent avec ce qui est gardé sur ce téléphone.',
      action: 'Réessayer',
    },
    asked: {
      title: (app: string) => `${app} demande votre accord`,
      text: (app: string) => `Vous reviendrez à ${app}.`,
      action: 'Continuer',
    },
  },
  notifications: {
    group: 'Notifications',
    title: 'Notifications',
    detail: 'Pour les nouveaux e-mails, les événements et ce qu’on vous partage',
    delay:
      'Vérifiées toutes les 15 minutes. Quand le téléphone dort, Android peut les retarder d’une heure ou plus.',
    live: 'Sans attendre',
    liveDetail:
      'Garde une connexion ouverte. Consomme plus de batterie et affiche une notification permanente.',
    lastCheck: (when: string) => `Dernière vérification : ${when}`,
    never: 'Pas encore vérifiées',
    checkNow: 'Vérifier',
    what: 'Ce qui vous est signalé',
    blocked: {
      title: 'Android bloque les notifications',
      text: 'Autorisez-les dans les réglages du téléphone.',
      action: 'Ouvrir les réglages',
    },
    limited: {
      title: 'Android peut encore les retarder',
      text: 'Laissez Ismou fonctionner sans limite de batterie.',
      action: 'Autoriser',
    },
    failed: 'Votre serveur n’a pas répondu à la dernière vérification.',
  },
  error: {
    title: 'Un problème est survenu',
    description: 'Ismou a rencontré un problème. Réessayez.',
    retry: 'Réessayer',
  },
};

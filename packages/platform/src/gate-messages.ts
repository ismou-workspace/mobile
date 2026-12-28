import type { AppIconId } from '@ismou-workspace/mobile-ui';

/** What the sign-in gates say, in the phone's language (the account's isn't known yet). */
export interface GateMessages {
  missing: { title: string; text: string; action: string };
  signedOut: { title: string; text: string; action: string };
  signInRequired: { title: string; text: (app: string) => string; action: string };
  consent: { title: (app: string) => string; action: string };
  /** What each app asks the account for. */
  rights: Partial<Record<AppIconId, string>>;
  noApp: { title: (app: string) => string; text: string; action: string };
  unreachable: { title: string; text: string; action: string };
  openFailed: string;
}

export const en: GateMessages = {
  missing: {
    title: 'Install Ismou',
    text: 'The Ismou app signs you in for all the apps on this phone.',
    action: 'Get Ismou',
  },
  signedOut: {
    title: 'Sign in with Ismou',
    text: 'Once, for all the Ismou apps on this phone.',
    action: 'Sign in',
  },
  signInRequired: {
    title: 'Your session has ended',
    text: (app) => `Sign in again to keep using ${app}.`,
    action: 'Sign in',
  },
  consent: { title: (app) => `${app} needs your permission`, action: 'Continue' },
  rights: {
    artemis: 'Use Artemis and see who you are.',
    contacts: 'See and change your contacts.',
    pass: 'See who you are.',
  },
  noApp: {
    title: (app) => `${app} isn’t on your Ismou`,
    text: 'Ask your administrator to add it.',
    action: 'Try again',
  },
  unreachable: {
    title: 'Can’t reach your server',
    text: 'Check your connection and try again.',
    action: 'Try again',
  },
  openFailed: 'The Ismou app couldn’t be opened.',
};

export const fr: GateMessages = {
  missing: {
    title: 'Installez Ismou',
    text: 'L’app Ismou vous connecte pour toutes les apps de ce téléphone.',
    action: 'Obtenir Ismou',
  },
  signedOut: {
    title: 'Se connecter avec Ismou',
    text: 'Une seule fois, pour toutes les apps Ismou de ce téléphone.',
    action: 'Se connecter',
  },
  signInRequired: {
    title: 'Votre connexion a pris fin',
    text: (app) => `Reconnectez-vous pour continuer à utiliser ${app}.`,
    action: 'Se connecter',
  },
  consent: { title: (app) => `${app} a besoin de votre accord`, action: 'Continuer' },
  rights: {
    artemis: 'Utiliser Artemis et voir qui vous êtes.',
    contacts: 'Voir et modifier vos contacts.',
    pass: 'Voir qui vous êtes.',
  },
  noApp: {
    title: (app) => `${app} n’est pas sur votre Ismou`,
    text: 'Demandez à votre administrateur de l’ajouter.',
    action: 'Réessayer',
  },
  unreachable: {
    title: 'Ismou est injoignable',
    text: 'Vérifiez votre connexion, puis réessayez.',
    action: 'Réessayer',
  },
  openFailed: 'L’app Ismou n’a pas pu s’ouvrir.',
};

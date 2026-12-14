/** What the sign-in gates say, in the phone's language (the account's isn't known yet). */
export interface GateMessages {
  signedOutTitle: (app: string) => string;
  signedOutDescription: (app: string) => string;
  signIn: string;
  signInRequiredTitle: string;
  signInRequiredDescription: (name: string) => string;
  signInAgain: string;
  consentTitle: string;
  consentDescription: (app: string) => string;
  consent: string;
  noAppTitle: (app: string) => string;
  noAppDescription: (app: string, server: string) => string;
  unreachableTitle: string;
  unreachableDescription: string;
  retry: string;
  missingTitle: string;
  missingDescription: (app: string) => string;
  openFailed: string;
}

export const en: GateMessages = {
  signedOutTitle: (app) => `Welcome to ${app}`,
  signedOutDescription: (app) =>
    `${app} uses your Ismou account. Sign in once with the Ismou app and every Ismou app on this phone is signed in.`,
  signIn: 'Sign in with Ismou',
  signInRequiredTitle: 'Your sign-in has ended',
  signInRequiredDescription: (name) => `${name}, sign in again with the Ismou app to continue.`,
  signInAgain: 'Sign in again with Ismou',
  consentTitle: 'Ismou needs your approval',
  consentDescription: (app) => `Open the Ismou app and sign in again to allow ${app}.`,
  consent: 'Continue with Ismou',
  noAppTitle: (app) => `${app} isn’t available`,
  noAppDescription: (app, server) => `The Ismou at ${server} doesn’t offer ${app} to you.`,
  unreachableTitle: 'Can’t reach Ismou',
  unreachableDescription: 'Check your connection, then try again.',
  retry: 'Try again',
  missingTitle: 'Install the Ismou app',
  missingDescription: (app) =>
    `${app} signs in through the Ismou app, which isn’t on this phone yet. Install it, then come back.`,
  openFailed: 'The Ismou app couldn’t be opened.',
};

export const fr: GateMessages = {
  signedOutTitle: (app) => `Bienvenue dans ${app}`,
  signedOutDescription: (app) =>
    `${app} utilise votre compte Ismou. Connectez-vous une fois avec l’app Ismou : toutes les apps Ismou du téléphone le sont alors.`,
  signIn: 'Se connecter avec Ismou',
  signInRequiredTitle: 'Votre connexion a pris fin',
  signInRequiredDescription: (name) => `${name}, reconnectez-vous avec l’app Ismou pour continuer.`,
  signInAgain: 'Se reconnecter avec Ismou',
  consentTitle: 'Ismou a besoin de votre accord',
  consentDescription: (app) => `Ouvrez l’app Ismou et reconnectez-vous pour autoriser ${app}.`,
  consent: 'Continuer avec Ismou',
  noAppTitle: (app) => `${app} n’est pas disponible`,
  noAppDescription: (app, server) => `L’Ismou ${server} ne vous propose pas ${app}.`,
  unreachableTitle: 'Ismou est injoignable',
  unreachableDescription: 'Vérifiez votre connexion, puis réessayez.',
  retry: 'Réessayer',
  missingTitle: 'Installez l’app Ismou',
  missingDescription: (app) =>
    `${app} se connecte grâce à l’app Ismou, qui n’est pas encore sur ce téléphone. Installez-la, puis revenez.`,
  openFailed: 'L’app Ismou n’a pas pu s’ouvrir.',
};

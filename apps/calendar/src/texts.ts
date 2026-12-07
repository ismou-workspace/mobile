import { locale } from '@ismou-workspace/mobile-ui';

const en = {
  name: 'Calendar',
  headline: 'Your Ismou calendars, on this phone',
  description:
    'They show in your phone’s calendar app (Samsung Calendar…), and what you create or change there goes to Ismou.',
  permissionsReason:
    'To put your calendars into the phone’s calendar, and to tell you when a change can’t go to Ismou.',
  countLabel: (count: number) => `${count} event${count === 1 ? '' : 's'} over the next 13 months`,
  openApp: 'Open the calendar',
  openAppHint: 'Your phone’s calendar app, where your Ismou calendars show.',
  footnote:
    'Calendars bridged from elsewhere (Google…) are hidden at first: show them from your calendar app’s settings. Changing one occurrence of a repeating event isn’t possible; deleting it is.',
};

type Texts = typeof en;

const fr: Texts = {
  name: 'Agenda',
  headline: 'Vos agendas Ismou, sur ce téléphone',
  description:
    'Ils s’affichent dans l’application Agenda de votre téléphone (Samsung Agenda…), et ce que vous y créez ou modifiez va dans Ismou.',
  permissionsReason:
    'Pour placer vos agendas dans l’agenda du téléphone, et vous prévenir quand une modification ne peut pas aller dans Ismou.',
  countLabel: (count: number) =>
    `${count} événement${count > 1 ? 's' : ''} dans les 13 prochains mois`,
  openApp: 'Ouvrir l’agenda',
  openAppHint: 'L’application Agenda du téléphone, où vos agendas Ismou s’affichent.',
  footnote:
    'Les agendas venant d’ailleurs (Google…) sont masqués au début : affichez-les depuis les réglages de votre application Agenda. Modifier une seule occurrence d’un événement récurrent n’est pas possible : seule sa suppression l’est.',
};

export const texts: Texts = locale === 'fr' ? fr : en;

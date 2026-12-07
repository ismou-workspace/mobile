import { locale } from '@ismou-workspace/mobile-ui';

const en = {
  name: 'Contacts',
  headline: 'Your Ismou contacts, on this phone',
  description:
    'They show in your phone’s contacts app, and what you create or change there goes to Ismou.',
  permissionsReason:
    'To put your contacts into the phone’s, and to tell you when a change can’t go to Ismou.',
  countLabel: (count: number) => `${count} contact${count === 1 ? '' : 's'}`,
  openApp: 'Open the contacts',
  openAppHint: 'Your phone’s contacts app, where your Ismou contacts show.',
  footnote:
    'Ismou keeps every part of a contact: names, phones, emails, addresses, websites, dates, company, note, photo and favorites. Instant messaging and groups stay on the phone, and so does a photo set on the phone.',
};

type Texts = typeof en;

const fr: Texts = {
  name: 'Contacts',
  headline: 'Vos contacts Ismou, sur ce téléphone',
  description:
    'Ils s’affichent dans l’application Contacts de votre téléphone, et ce que vous y créez ou modifiez va dans Ismou.',
  permissionsReason:
    'Pour placer vos contacts dans ceux du téléphone, et vous prévenir quand une modification ne peut pas aller dans Ismou.',
  countLabel: (count: number) => `${count} contact${count > 1 ? 's' : ''}`,
  openApp: 'Ouvrir les contacts',
  openAppHint: 'L’application Contacts du téléphone, où vos contacts Ismou s’affichent.',
  footnote:
    'Ismou garde tout d’un contact : noms, téléphones, e-mails, adresses, sites, dates, entreprise, note, photo et favoris. La messagerie instantanée et les groupes restent sur le téléphone, comme une photo choisie sur le téléphone.',
};

export const texts: Texts = locale === 'fr' ? fr : en;

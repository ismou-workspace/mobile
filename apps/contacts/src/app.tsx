import { SYNC_AUTHORITIES } from '@ismou-workspace/mobile-native-core';
import { BridgeScreen, locale } from '@ismou-workspace/mobile-ui';
import { PermissionsAndroid } from 'react-native';

const texts =
  locale === 'fr'
    ? {
        title: 'Ismou Contacts',
        description:
          'Vos contacts Ismou dans l’application Contacts de votre téléphone : ils s’y affichent, et ce que vous y créez ou modifiez va dans Ismou.',
        permissionsReason:
          'Pour placer vos contacts dans ceux du téléphone, et vous prévenir quand une modification ne peut pas aller dans Ismou.',
        countLabel: (count: number) => `${count} contact${count > 1 ? 's' : ''}`,
        footnote:
          'Ismou garde pour chaque contact un nom, un e-mail, un téléphone, une entreprise et un anniversaire ; le reste ne quitte pas le téléphone.',
      }
    : {
        title: 'Ismou Contacts',
        description:
          'Your Ismou contacts in your phone’s contacts app: they show there, and what you create or change there goes to Ismou.',
        permissionsReason:
          'To put your contacts into the phone’s, and to tell you when a change can’t go to Ismou.',
        countLabel: (count: number) => `${count} contact${count === 1 ? '' : 's'}`,
        footnote:
          'Ismou keeps one name, email, phone, company and birthday per contact; anything else stays on the phone.',
      };

export default function App() {
  return (
    <BridgeScreen
      {...texts}
      authority={SYNC_AUTHORITIES.contacts}
      permissions={[
        PermissionsAndroid.PERMISSIONS.READ_CONTACTS,
        PermissionsAndroid.PERMISSIONS.WRITE_CONTACTS,
      ]}
    />
  );
}

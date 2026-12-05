import { SYNC_AUTHORITIES } from '@ismou-workspace/mobile-native-core';
import { BridgeScreen, locale } from '@ismou-workspace/mobile-ui';
import { PermissionsAndroid } from 'react-native';

const texts =
  locale === 'fr'
    ? {
        title: 'Ismou Agenda',
        description:
          'Vos agendas Ismou dans l’application Agenda de votre téléphone (Samsung Agenda…) : ils s’y affichent, et ce que vous y créez ou modifiez va dans Ismou.',
        permissionsReason:
          'Pour placer vos agendas dans l’agenda du téléphone, et vous prévenir quand une modification ne peut pas aller dans Ismou.',
        countLabel: (count: number) =>
          `${count} événement${count > 1 ? 's' : ''} dans les 13 prochains mois`,
        footnote:
          'Les agendas venant d’ailleurs (Google…) sont masqués au début : affichez-les depuis les réglages de votre application Agenda. Modifier une seule occurrence d’un événement récurrent n’est pas possible : seule sa suppression l’est.',
      }
    : {
        title: 'Ismou Calendar',
        description:
          'Your Ismou calendars in your phone’s calendar app (Samsung Calendar…): they show there, and what you create or change there goes to Ismou.',
        permissionsReason:
          'To put your calendars into the phone’s calendar, and to tell you when a change can’t go to Ismou.',
        countLabel: (count: number) =>
          `${count} event${count === 1 ? '' : 's'} over the next 13 months`,
        footnote:
          'Calendars bridged from elsewhere (Google…) are hidden at first: show them from your calendar app’s settings. Changing one occurrence of a repeating event isn’t possible; deleting it is.',
      };

export default function App() {
  return (
    <BridgeScreen
      {...texts}
      authority={SYNC_AUTHORITIES.calendar}
      permissions={[
        PermissionsAndroid.PERMISSIONS.READ_CALENDAR,
        PermissionsAndroid.PERMISSIONS.WRITE_CALENDAR,
      ]}
    />
  );
}

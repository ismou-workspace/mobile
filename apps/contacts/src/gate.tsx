import { IsmouGate, type PlatformGate } from '@ismou-workspace/mobile-platform';

/** What shows until the Ismou account lets Contacts in: the platform's gate, with Contacts's icon. */
export function renderGate(gate: PlatformGate) {
  return <IsmouGate gate={gate} app={{ brand: 'contacts', name: 'Contacts' }} />;
}

import { IsmouGate, type PlatformGate } from '@ismou-workspace/mobile-platform';

/** What shows until Artemis's session is open: the platform's gate, with Artemis's icon. */
export function renderGate(gate: PlatformGate) {
  return <IsmouGate gate={gate} app={{ brand: 'artemis', name: 'Artemis' }} />;
}

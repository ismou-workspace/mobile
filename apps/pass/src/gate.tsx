import { IsmouGate, type PlatformGate } from '@ismou-workspace/mobile-platform';

/** What shows until the Ismou account lets Pass in: the platform's gate, with Pass's icon. */
export function renderGate(gate: PlatformGate) {
  return <IsmouGate gate={gate} app={{ id: 'pass', name: 'Pass' }} />;
}

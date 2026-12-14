import { IsmouGate, type PlatformGate } from '@ismou-workspace/mobile-platform';
import { PASS_BRAND } from './brand';

/** What shows until the Ismou account lets Pass in: the platform's gate, with Pass's icon. */
export function renderGate(gate: PlatformGate) {
  return <IsmouGate gate={gate} app={{ brand: PASS_BRAND, name: 'Pass' }} />;
}

import { IsmouGate, type PlatformGate } from '@ismou-workspace/mobile-platform';
import { useEffect } from 'react';
import { eraseDrafts } from './composer/drafts';

function Gate({ gate }: { gate: PlatformGate }) {
  const signedOut = gate.status === 'signed-out' || gate.status === 'ismou-missing';
  useEffect(() => {
    if (signedOut) void eraseDrafts();
  }, [signedOut]);
  return <IsmouGate gate={gate} app={{ id: 'artemis', name: 'Artemis' }} />;
}

/** What shows until Artemis's session is open: the platform's gate, with Artemis's icon. */
export const renderGate = (gate: PlatformGate) => <Gate gate={gate} />;

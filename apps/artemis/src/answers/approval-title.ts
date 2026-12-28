import type { Approval } from '@ismou-workspace/artemis-contracts';
import type { en } from '@/translations/en';

/** The words of an approval's effect: a `change` that acts on nothing yet adds. */
export const approvalWords = ({ effect, adds }: Approval, t: typeof en.approval) =>
  t[effect === 'change' && adds ? 'add' : effect];

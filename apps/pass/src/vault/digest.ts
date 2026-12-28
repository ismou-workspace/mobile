import type { Digest } from '@ismou-workspace/pass-contracts/items';
import { vault } from './bridge';

/** The phone's SHA for the contracts' health check. */
export const digest: Digest = async (algorithm, bytes) =>
  new Uint8Array(await vault.digest(algorithm, new Uint8Array(bytes))).buffer;

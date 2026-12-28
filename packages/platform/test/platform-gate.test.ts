import type { IsmouAccount } from '@ismou-workspace/mobile-account';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const openIsmou = vi.hoisted(() => vi.fn());
vi.mock('@ismou-workspace/mobile-account', () => ({
  openIsmou,
  codeOf: (error: unknown) =>
    typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : undefined,
}));

const { gateOfFailure, openIsmouQuietly } = await import('../src/platform-gate');

const account: IsmouAccount = {
  name: 'ada@example.com',
  server: 'https://ismou.example',
  accountId: 'ada',
  displayName: 'Ada',
  granted: [],
};

beforeEach(() => {
  openIsmou.mockReset().mockResolvedValue(undefined);
});

describe('the gate, when the app’s session couldn’t open', () => {
  it('sends to the Ismou app when the device has no account any more', async () => {
    const gate = gateOfFailure('SIGNED_OUT', account, vi.fn());
    if (gate.status !== 'signed-out') throw new Error(gate.status);
    await gate.openIsmou();
    expect(openIsmou).toHaveBeenCalledOnce();
  });

  it('sends to the Ismou app to sign in again, with no consent asked', async () => {
    const gate = gateOfFailure('SIGN_IN_REQUIRED', account, vi.fn(), 'pass');
    if (gate.status !== 'sign-in-required') throw new Error(gate.status);
    await gate.openIsmou();
    expect(openIsmou).toHaveBeenCalledOnce();
    expect(openIsmou.mock.calls[0]?.[0]).toBeUndefined();
  });

  it('sends to the Ismou app to allow the app, asking for the scope it needs', async () => {
    const gate = gateOfFailure('CONSENT_REQUIRED', account, vi.fn(), 'pass');
    if (gate.status !== 'consent-required') throw new Error(gate.status);
    await gate.openIsmou();
    expect(openIsmou).toHaveBeenCalledOnce();
    expect(openIsmou).toHaveBeenCalledWith('pass');
  });

  it('says the account’s Ismou has no such app', () => {
    const retry = vi.fn();
    expect(gateOfFailure('NO_APP', account, retry)).toEqual({ status: 'no-app', account, retry });
  });

  it('offers to try again when the app can’t be reached', () => {
    const retry = vi.fn();
    expect(gateOfFailure(undefined, account, retry)).toEqual({
      status: 'unreachable',
      account,
      retry,
    });
  });
});

describe('opening the Ismou app', () => {
  it('says nothing when the Ismou app isn’t installed: the gate shows it already', async () => {
    openIsmou.mockRejectedValue(Object.assign(new Error('No app'), { code: 'NOT_INSTALLED' }));
    await expect(openIsmouQuietly()).resolves.toBeUndefined();
  });

  it('lets another failure through', async () => {
    openIsmou.mockRejectedValue(Object.assign(new Error('Boom'), { code: 'NO_ACTIVITY' }));
    await expect(openIsmouQuietly()).rejects.toThrow('Boom');
  });
});

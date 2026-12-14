import type { IsmouAccount } from '@ismou-workspace/mobile-account';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const signIn = vi.hoisted(() => vi.fn());
vi.mock('@ismou-workspace/mobile-account', () => ({ signIn }));

const { gateOfFailure } = await import('../src/platform-gate');

const account: IsmouAccount = {
  name: 'ada@example.com',
  server: 'https://ismou.example',
  accountId: 'ada',
  displayName: 'Ada',
};

beforeEach(() => {
  signIn.mockReset().mockResolvedValue(account);
});

describe('the gate, when the app’s session couldn’t open', () => {
  it('asks to sign in when the device has no account any more', () => {
    expect(gateOfFailure('SIGNED_OUT', account, vi.fn()).status).toBe('signed-out');
  });

  it('asks to sign in again, then opens the session again', async () => {
    const retry = vi.fn();
    const gate = gateOfFailure('SIGN_IN_REQUIRED', account, retry);
    if (gate.status !== 'sign-in-required') throw new Error(gate.status);

    await gate.signIn();

    expect(signIn).toHaveBeenCalledOnce();
    expect(retry).toHaveBeenCalledOnce();
  });

  it('asks to allow the app, then opens the session again', async () => {
    const retry = vi.fn();
    const gate = gateOfFailure('CONSENT_REQUIRED', account, retry);
    if (gate.status !== 'consent-required') throw new Error(gate.status);

    await gate.allow();

    expect(retry).toHaveBeenCalledOnce();
  });

  it('says nothing to a person who backs out of signing in, and opens again', async () => {
    signIn.mockRejectedValue(Object.assign(new Error('Cancelled'), { code: 'CANCELLED' }));
    const retry = vi.fn();
    const gate = gateOfFailure('CONSENT_REQUIRED', account, retry);
    if (gate.status !== 'consent-required') throw new Error(gate.status);

    await expect(gate.allow()).resolves.toBeUndefined();
    expect(retry).toHaveBeenCalledOnce();
  });

  it('lets another failure of signing in through', async () => {
    signIn.mockRejectedValue(Object.assign(new Error('Failed'), { code: 'SIGN_IN_FAILED' }));
    const gate = gateOfFailure('SIGN_IN_REQUIRED', account, vi.fn());
    if (gate.status !== 'sign-in-required') throw new Error(gate.status);

    await expect(gate.signIn()).rejects.toThrow('Failed');
  });

  it('says the account’s Ismou has no such app', () => {
    expect(gateOfFailure('NO_APP', account, vi.fn())).toEqual({ status: 'no-app', account });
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

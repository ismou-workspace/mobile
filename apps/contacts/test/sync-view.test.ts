import { describe, expect, it } from 'vitest';
import { minutesUntil, noticeOf } from '../src/sync-view';

const status = {
  lastSyncAt: 1,
  lastError: null,
  count: 2,
  syncing: false,
  enabled: true,
  nextAttemptAt: null,
  autoSync: true,
  online: true,
};

describe('noticeOf', () => {
  it('says nothing of a sync that goes well, or is off', () => {
    expect(noticeOf(status, true, false)).toBeNull();
    expect(noticeOf({ ...status, enabled: false, lastError: 'x' }, true, false)).toBeNull();
  });

  it('is blocked once refused, or once access is taken back', () => {
    expect(noticeOf({ ...status, lastSyncAt: null }, false, false)).toBeNull();
    expect(noticeOf({ ...status, lastSyncAt: null }, false, true)).toBe('blocked');
    expect(noticeOf(status, false, false)).toBe('blocked');
  });

  it('says one thing, the nearest cause first', () => {
    const failed = { ...status, lastError: 'x' };
    expect(noticeOf({ ...failed, online: false, autoSync: false }, true, false)).toBe('offline');
    expect(noticeOf({ ...failed, autoSync: false }, true, false)).toBe('autoSync');
    expect(noticeOf(failed, true, false)).toBe('failed');
    expect(noticeOf({ ...failed, syncing: true }, true, false)).toBeNull();
  });
});

describe('minutesUntil', () => {
  it('rounds up, one minute at least', () => {
    expect(minutesUntil(90_000, 0)).toBe(2);
    expect(minutesUntil(0, 90_000)).toBe(1);
    expect(minutesUntil(null, 5)).toBe(1);
  });
});

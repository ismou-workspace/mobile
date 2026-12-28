import type { VaultErrorCode } from '@ismou-workspace/mobile-pass-vault';

export * as vault from '@ismou-workspace/mobile-pass-vault';

const ERROR_CODES: Record<VaultErrorCode, true> = {
  WRONG_PASSWORD: true,
  NOT_SET_UP: true,
  OFFLINE: true,
  LOCKED: true,
  REVISION_CONFLICT: true,
  UNAUTHORIZED: true,
  BIOMETRIC_CANCELLED: true,
  BIOMETRIC_LOCKED_OUT: true,
  BIOMETRIC_CHANGED: true,
  BIOMETRIC_UNAVAILABLE: true,
  BIOMETRIC_FAILED: true,
  NEEDS_BIOMETRIC: true,
  PASSWORD_DUE: true,
  UNKNOWN: true,
};

/** The code of a vault failure, `UNKNOWN` for anything else. */
export function vaultErrorCode(error: unknown): VaultErrorCode {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && Object.hasOwn(ERROR_CODES, code)
    ? (code as VaultErrorCode)
    : 'UNKNOWN';
}

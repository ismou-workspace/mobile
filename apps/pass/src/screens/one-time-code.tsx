import { ListRow, ProgressRing } from '@ismou-workspace/mobile-ui';
import { useEffect, useMemo, useState } from 'react';
import { formatCode, parseTotp, secondsLeft, totpCode } from '../domain/totp';
import { useMessages } from '../translations';

/**
 * The current one-time code of a secret (an `otpauth://` address or a base32 key), its seconds left
 * as a ring. A tap copies the code. Recomputed every second, on the phone: no network.
 */
export function OneTimeCode({
  secret,
  onCopy,
}: {
  secret: string;
  onCopy: (code: string) => void;
}) {
  const t = useMessages();
  const account = useMemo(() => parseTotp(secret), [secret]);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (!account) return null;
  const code = totpCode(account, now);
  const left = secondsLeft(account.period, now);
  return (
    <ListRow
      title={formatCode(code)}
      description={t.item.codeChanges(left)}
      onPress={() => onCopy(code)}
      trailing={<ProgressRing progress={left / account.period} size={40} />}
    />
  );
}

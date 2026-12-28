import { ExpiringCode, Notice } from '@ismou-workspace/mobile-ui';
import { totpCode } from '@ismou-workspace/pass-contracts/items';
import { useEffect, useState } from 'react';
import { useMessages } from '../translations';

/** The current code of a setup key, computed on the phone; a key that doesn't work says so. */
export function OneTimeCode({
  label,
  secret,
  onCopy,
  onEdit,
}: {
  label: string;
  secret: string;
  onCopy: (code: string) => void;
  onEdit?: () => void;
}) {
  const t = useMessages().item;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const current = totpCode(secret, now);
  if (!current) {
    return (
      <Notice
        tone="coral"
        title={t.noCode.title}
        text={t.noCode.text}
        action={onEdit ? { label: t.noCode.edit, onPress: onEdit } : undefined}
      />
    );
  }
  return (
    <ExpiringCode
      label={label}
      code={current.code}
      until={now + current.remainingMs}
      period={current.period}
      onCopy={() => onCopy(current.code)}
      copyLabel={t.copyOf(label)}
    />
  );
}

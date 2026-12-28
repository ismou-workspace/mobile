import { Notice } from '@ismou-workspace/mobile-ui';
import type { DecryptedItem } from '@ismou-workspace/pass-contracts/items';
import { useEffect, useState } from 'react';
import { type ItemAlert, itemAlert } from '../domain/health';
import { useMessages } from '../translations';
import { useVaultData } from '../vault/data';
import { digest } from '../vault/digest';

/** What is wrong with a login's password, with the way to change it. */
export function ItemAlertNotice({ item, onChange }: { item: DecryptedItem; onChange: () => void }) {
  const t = useMessages();
  const { items, settings } = useVaultData();
  const [alert, setAlert] = useState<ItemAlert | null>(null);

  useEffect(() => {
    let current = true;
    void itemAlert(item, items ?? [], settings, digest).then((next) => {
      if (current) setAlert(next);
    });
    return () => {
      current = false;
    };
  }, [item, items, settings]);

  if (!alert) return null;
  const action = { label: t.item.changePassword, onPress: onChange };
  if (alert.kind === 'breached') {
    return (
      <Notice
        tone="coral"
        title={t.item.breached.title}
        text={t.item.breached.text(alert.count)}
        action={action}
      />
    );
  }
  if (alert.kind === 'reused') {
    const titles = alert.others.map(({ content }) => content.title || t.list.untitled).join(', ');
    return (
      <Notice
        tone="butter"
        title={t.item.reused.title(titles)}
        text={t.item.reused.text}
        action={action}
      />
    );
  }
  return (
    <Notice
      tone="butter"
      title={t.item.weak.title}
      text={t.item.weak.text(t.strength(alert.score))}
      action={action}
    />
  );
}

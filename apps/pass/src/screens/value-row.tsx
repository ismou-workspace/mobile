import { IconButton, Row } from '@ismou-workspace/mobile-ui';
import { CopyIcon } from 'phosphor-react-native';
import type { ReactNode } from 'react';
import { useMessages } from '../translations';

/** A value of an item with its label: a press or its button copies it. */
export function ValueRow({
  label,
  value,
  onCopy,
  extra,
}: {
  label: string;
  value: string;
  onCopy?: () => void;
  /** Before the copy button. */
  extra?: ReactNode;
}) {
  const t = useMessages().item;
  return (
    <Row
      title={value}
      detail={label}
      onPress={onCopy}
      end={
        <>
          {extra}
          {onCopy ? <IconButton icon={CopyIcon} label={t.copyOf(label)} onPress={onCopy} /> : null}
        </>
      }
    />
  );
}

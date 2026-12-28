import type { ReactNode } from 'react';
import { Row } from './row';
import { Switch } from './switch';
import { colors, tint } from './tokens';
import type { Icon } from './types';

/** A setting: what it is, what it does, and what changes it. */
export function SettingRow({
  icon: Drawing,
  title,
  detail,
  end,
  value,
  onChange,
  onPress,
  chevron,
  danger = false,
  disabled = false,
}: {
  icon?: Icon;
  title: string;
  detail?: string;
  end?: ReactNode;
  /** With `onChange`, the row is a switch. */
  value?: boolean;
  onChange?: (value: boolean) => void;
  onPress?: () => void;
  chevron?: boolean;
  danger?: boolean;
  disabled?: boolean;
}) {
  const ink = danger ? tint('coral').ink : undefined;
  return (
    <Row
      media={Drawing ? <Drawing size={24} color={ink ?? colors.ink} /> : undefined}
      title={title}
      detail={detail}
      color={ink}
      chevron={chevron}
      disabled={disabled}
      checked={onChange ? value : undefined}
      onPress={onChange ? () => onChange(!value) : onPress}
      end={
        onChange ? (
          <Switch value={value === true} onChange={onChange} label={title} disabled={disabled} />
        ) : (
          end
        )
      }
    />
  );
}

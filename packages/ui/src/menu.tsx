import { CheckIcon } from 'phosphor-react-native';
import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { Row } from './row';
import { Sheet } from './sheet';
import { colors, tint } from './tokens';
import type { Icon } from './types';

export interface MenuItem {
  label: string;
  detail?: string;
  icon?: Icon;
  onPress: () => void;
  danger?: boolean;
  disabled?: boolean;
  /** A tick: the current choice, or a switch that is on. */
  checked?: boolean;
}

/** A sheet of actions, rows of 56: choosing one closes it. */
export function Menu({
  visible,
  onClose,
  items,
  title,
  head,
}: {
  visible: boolean;
  onClose: () => void;
  items: readonly MenuItem[];
  title?: string;
  head?: ReactNode;
}) {
  return (
    <Sheet visible={visible} onClose={onClose} title={title} head={head}>
      {items.map(({ icon: Drawing, ...item }) => (
        <Row
          key={item.label}
          title={item.label}
          detail={item.detail}
          disabled={item.disabled}
          color={item.danger ? tint('coral').ink : undefined}
          media={
            Drawing ? (
              <Drawing size={24} color={item.danger ? tint('coral').ink : colors.ink} />
            ) : undefined
          }
          end={
            item.checked ? <CheckIcon size={20} weight="bold" style={styles.check} /> : undefined
          }
          checked={item.checked}
          onPress={() => {
            onClose();
            item.onPress();
          }}
        />
      ))}
    </Sheet>
  );
}

const styles = StyleSheet.create({ check: { marginRight: 8 } });

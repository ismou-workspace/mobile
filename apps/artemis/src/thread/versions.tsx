import type { ArtemisUIMessage } from '@ismou-workspace/artemis-contracts';
import { IconButton, Text } from '@ismou-workspace/mobile-ui';
import { CaretLeftIcon, CaretRightIcon } from 'phosphor-react-native';
import { StyleSheet, View } from 'react-native';
import { useMessages } from '@/translations';

/** "1 of 2": the other versions of a message. */
export function Versions({
  message,
  disabled,
  onSelect,
}: {
  message: ArtemisUIMessage;
  disabled: boolean;
  onSelect: (messageId: string) => void;
}) {
  const t = useMessages().message;
  const versions = message.metadata?.versionIds ?? [];
  if (versions.length < 2) return null;
  const at = versions.indexOf(message.id);
  const go = (to: number) => {
    const id = versions[to];
    if (id) onSelect(id);
  };
  return (
    <View style={styles.row}>
      <IconButton
        icon={CaretLeftIcon}
        label={t.previous}
        disabled={disabled || at <= 0}
        onPress={() => go(at - 1)}
      />
      <Text variant="small">{t.version(at + 1, versions.length)}</Text>
      <IconButton
        icon={CaretRightIcon}
        label={t.next}
        disabled={disabled || at >= versions.length - 1}
        onPress={() => go(at + 1)}
      />
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center' } });

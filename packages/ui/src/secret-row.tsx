import { useSharedMessages } from '@ismou-workspace/translations/react';
import { CopyIcon, EyeIcon, EyeSlashIcon } from 'phosphor-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { IconButton } from './icon-button';
import { Text } from './text';
import { colors, radii } from './tokens';

/** A secret: dots until shown, copied without being shown. */
export function SecretRow({
  label,
  value,
  onCopy,
}: {
  label: string;
  value: string;
  onCopy?: () => void;
}) {
  const t = useSharedMessages().ui.secretRow;
  const [shown, setShown] = useState(false);
  return (
    <View style={styles.row}>
      <View style={styles.texts}>
        <Text variant="small">{label}</Text>
        <Text style={styles.value} selectable={shown}>
          {shown ? value : '••••••••••'}
        </Text>
      </View>
      <IconButton
        icon={shown ? EyeSlashIcon : EyeIcon}
        label={shown ? t.hide(label) : t.show(label)}
        onPress={() => setShown((current) => !current)}
      />
      {onCopy ? <IconButton icon={CopyIcon} label={t.copy(label)} onPress={onCopy} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingLeft: 16,
    paddingRight: 4,
    paddingVertical: 8,
    borderRadius: radii.inner,
    backgroundColor: colors.mist,
  },
  texts: { flex: 1 },
  value: { fontVariant: ['tabular-nums'] },
});

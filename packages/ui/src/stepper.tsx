import { useSharedMessages } from '@ismou-workspace/translations/react';
import { MinusIcon, PlusIcon } from 'phosphor-react-native';
import { StyleSheet, View } from 'react-native';
import { IconButton } from './icon-button';
import { step } from './stepper-logic';
import { Text } from './text';

export function Stepper({
  value,
  onChange,
  min,
  max,
  label,
}: {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  label: string;
}) {
  const t = useSharedMessages().ui.stepper;
  return (
    <View style={styles.row} accessibilityLabel={`${label}, ${value}`}>
      <IconButton
        icon={MinusIcon}
        variant="mist"
        label={`${t.less}, ${label}`}
        disabled={value <= min}
        onPress={() => onChange(step(value, -1, min, max))}
      />
      <Text style={styles.value} accessibilityLiveRegion="polite">
        {value}
      </Text>
      <IconButton
        icon={PlusIcon}
        variant="mist"
        label={`${t.more}, ${label}`}
        disabled={value >= max}
        onPress={() => onChange(step(value, 1, min, max))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  value: { minWidth: 36, textAlign: 'center', fontVariant: ['tabular-nums'] },
});

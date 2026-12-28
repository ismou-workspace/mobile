import { useSharedMessages } from '@ismou-workspace/translations/react';
import { StyleSheet, View } from 'react-native';
import { Text } from './text';
import { colors, radii } from './tokens';

/** The key that gets back in, its groups numbered so they can be copied by hand. */
export function RescueKey({ value }: { value: string }) {
  const t = useSharedMessages().ui.rescueKey;
  const groups = value.split(/[\s-]+/).filter(Boolean);
  return (
    <View style={styles.box} accessible accessibilityLabel={`${t.label}: ${value}`}>
      {groups.map((group, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the groups are places
        <View key={index} style={styles.group}>
          <Text variant="small">{index + 1}</Text>
          <Text style={styles.text}>{group}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    padding: 16,
    borderRadius: radii.inner,
    backgroundColor: colors.mist,
  },
  group: { flexDirection: 'row', gap: 6, alignItems: 'baseline', width: '30%', flexGrow: 1 },
  text: { fontWeight: '600', fontVariant: ['tabular-nums'] },
});

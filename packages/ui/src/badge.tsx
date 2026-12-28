import { StyleSheet, View } from 'react-native';
import { Text } from './text';
import { colors, radii, type TintName, tint } from './tokens';
import type { Icon } from './types';

/** One or two words, an icon or a word beside the colour. */
export function Badge({
  label,
  icon: Drawing,
  tone,
}: {
  label: string;
  icon?: Icon;
  tone?: TintName;
}) {
  const ink = tone ? tint(tone).ink : colors.ink;
  return (
    <View style={[styles.badge, { backgroundColor: tone ? tint(tone).soft : colors.mist }]}>
      {Drawing ? <Drawing size={14} weight="bold" color={ink} /> : null}
      <Text variant="small" style={{ color: ink, fontWeight: '500' }}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    minHeight: 32,
    paddingHorizontal: 12,
    borderRadius: radii.pill,
  },
});

import { useSharedMessages } from '@ismou-workspace/translations/react';
import { CaretDownIcon } from 'phosphor-react-native';
import { StyleSheet, View } from 'react-native';
import { Press } from './pressable';
import { Text } from './text';
import { colors, shadows } from './tokens';

/** Her name under her feet, and while she works, what she does. */
export function ArtemisName({ doing, onPress }: { doing?: string; onPress: () => void }) {
  const t = useSharedMessages().ui.artemis;
  return (
    <Press
      onPress={onPress}
      accessibilityLabel={t.name}
      hitSlop={8}
      style={[styles.pill, doing ? styles.busy : null]}
    >
      <View style={styles.name}>
        <Text variant="small" style={styles.text}>
          {t.name}
        </Text>
        <CaretDownIcon size={12} weight="bold" color={colors.ink} />
      </View>
      {doing ? (
        <Text variant="small" numberOfLines={1} accessibilityLiveRegion="polite">
          {doing}
        </Text>
      ) : null}
    </Press>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignItems: 'center',
    minHeight: 32,
    maxWidth: 240,
    paddingHorizontal: 12,
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: colors.white,
    boxShadow: shadows.float,
  },
  busy: { paddingVertical: 6 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  text: { color: colors.ink, fontWeight: '500' },
});

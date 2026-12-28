import { useSharedMessages } from '@ismou-workspace/translations/react';
import { XIcon } from 'phosphor-react-native';
import { StyleSheet, View } from 'react-native';
import { IconButton } from './icon-button';
import { Text } from './text';
import { colors, shadows, tint } from './tokens';
import type { Icon } from './types';

/** Takes the bar's place while things are selected. */
export function SelectionBar({
  count,
  actions,
  onClose,
}: {
  count: number;
  actions: readonly { icon: Icon; label: string; onPress: () => void; danger?: boolean }[];
  onClose: () => void;
}) {
  const shared = useSharedMessages();
  return (
    <View style={styles.bar} accessibilityLabel={shared.ui.selection.label}>
      <IconButton icon={XIcon} label={shared.common.close} onPress={onClose} />
      <Text style={styles.count} accessibilityLiveRegion="polite">
        {shared.ui.selection.selected(count)}
      </Text>
      {actions.map(({ danger, ...action }) => (
        <IconButton key={action.label} color={danger ? tint('coral').ink : undefined} {...action} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    margin: 8,
    minHeight: 56,
    padding: 6,
    borderRadius: 28,
    backgroundColor: colors.white,
    boxShadow: shadows.float,
  },
  count: { flex: 1, fontWeight: '500' },
});

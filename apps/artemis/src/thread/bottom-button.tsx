import { colors, IconButton, shadows, Text } from '@ismou-workspace/mobile-ui';
import { ArrowDownIcon } from 'phosphor-react-native';
import { StyleSheet, View } from 'react-native';
import { useMessages } from '@/translations';

/** Back to the latest message; says when something came meanwhile. */
export function BottomButton({ fresh, onPress }: { fresh: boolean; onPress: () => void }) {
  const t = useMessages().page;
  return (
    <View style={styles.layer} pointerEvents="box-none">
      {fresh ? (
        <Text variant="small" accessibilityLiveRegion="polite" style={styles.fresh}>
          {t.newMessage}
        </Text>
      ) : null}
      <IconButton
        icon={ArrowDownIcon}
        label={t.toBottom}
        variant="white"
        onPress={onPress}
        style={styles.button}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, right: 0, bottom: 8, alignItems: 'center', gap: 4 },
  fresh: {
    backgroundColor: colors.white,
    paddingHorizontal: 8,
    borderRadius: 12,
    color: colors.ink,
  },
  button: { boxShadow: shadows.float },
});

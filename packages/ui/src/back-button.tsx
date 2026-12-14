import { useSharedMessages } from '@ismou-workspace/translations/react';
import { CaretLeftIcon } from 'phosphor-react-native';
import { Pressable } from 'react-native';
import { useColors } from './theme';

/** The back arrow of a header whose screen isn't a stack's (a drawer screen). */
export function BackButton({ onPress }: { onPress: () => void }) {
  const colors = useColors();
  const shared = useSharedMessages();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={shared.common.back}
      hitSlop={12}
      style={{ marginLeft: 8, marginRight: 4, padding: 4 }}
    >
      <CaretLeftIcon size={24} color={colors.text} />
    </Pressable>
  );
}

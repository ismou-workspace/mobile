import { Switch as NativeSwitch } from 'react-native';
import { useColors } from './theme';

/** A switch in the app's colour. */
export function Switch({
  value,
  onValueChange,
  label,
  disabled = false,
}: {
  value: boolean;
  onValueChange: (value: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  const colors = useColors();
  return (
    <NativeSwitch
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      accessibilityLabel={label}
      trackColor={{ false: colors.border, true: colors.accent }}
      thumbColor="#ffffff"
    />
  );
}

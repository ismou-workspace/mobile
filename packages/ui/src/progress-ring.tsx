import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { clamp } from './clamp';
import { Text } from './text';
import { useColors } from './theme';

/**
 * A circle filling clockwise from its top as `progress` (0 to 1) grows: a TOTP's countdown, with
 * `label` in its middle.
 */
export function ProgressRing({
  progress,
  size = 56,
  strokeWidth = 4,
  label,
}: {
  progress: number;
  size?: number;
  strokeWidth?: number;
  label?: string;
}) {
  const colors = useColors();
  const fraction = clamp(progress, 0, 1);
  const center = size / 2;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100) }}
      style={[styles.ring, { width: size, height: size }]}
    >
      <Svg width={size} height={size}>
        <Circle
          cx={center}
          cy={center}
          r={radius}
          stroke={colors.border}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <G rotation={-90} origin={`${center}, ${center}`}>
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={colors.accent}
            strokeWidth={strokeWidth}
            fill="none"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - fraction)}
          />
        </G>
      </Svg>
      {label !== undefined ? (
        <Text style={[styles.label, { fontSize: size * 0.3 }]}>{label}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { alignItems: 'center', justifyContent: 'center' },
  label: { position: 'absolute', fontWeight: '600', fontVariant: ['tabular-nums'] },
});

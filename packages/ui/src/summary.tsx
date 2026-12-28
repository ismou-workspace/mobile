import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTint } from './app-tint';
import { Button } from './button';
import { Text } from './text';
import { colors, radii } from './tokens';

const RADIUS = 38;
const ROUND = 2 * Math.PI * RADIUS;

/** One score of a whole, a sentence with its number, one action. One per page, on top. */
export function Summary({
  value,
  title,
  detail,
  action,
}: {
  /** 0 to 100. */
  value: number;
  title: string;
  detail?: string;
  action?: { label: string; onPress: () => void };
}) {
  const app = useTint();
  return (
    <View style={styles.box}>
      <View style={styles.top}>
        <View style={styles.ring}>
          <Svg width={88} height={88} viewBox="0 0 88 88">
            <Circle cx={44} cy={44} r={RADIUS} stroke={colors.white} strokeWidth={10} fill="none" />
            <Circle
              cx={44}
              cy={44}
              r={RADIUS}
              stroke={app.base}
              strokeWidth={10}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={ROUND}
              strokeDashoffset={ROUND * (1 - value / 100)}
              transform="rotate(-90 44 44)"
            />
          </Svg>
          <Text variant="subtitle" style={styles.value}>
            {value}
          </Text>
        </View>
        <View style={styles.texts} accessibilityLiveRegion="polite">
          <Text variant="subtitle">{title}</Text>
          {detail ? <Text variant="small">{detail}</Text> : null}
        </View>
      </View>
      {action ? <Button wide {...action} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 16, padding: 16, borderRadius: radii.box, backgroundColor: colors.mist },
  top: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  ring: { width: 88, height: 88 },
  value: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 32,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  texts: { flex: 1, gap: 4 },
});

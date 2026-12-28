import { useSharedMessages } from '@ismou-workspace/translations/react';
import { CopyIcon } from 'phosphor-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTint } from './app-tint';
import { IconButton } from './icon-button';
import { Text } from './text';
import { colors, radii } from './tokens';

const RADIUS = 14;
const ROUND = 2 * Math.PI * RADIUS;

/** A one-time code and the time it has left. */
export function ExpiringCode({
  label,
  code,
  until,
  period = 30,
  onCopy,
  copyLabel,
}: {
  label: string;
  code: string;
  /** When it changes, in milliseconds since 1970. */
  until: number;
  period?: number;
  onCopy?: () => void;
  copyLabel?: string;
}) {
  const shared = useSharedMessages();
  const app = useTint();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const left = Math.max(0, Math.ceil((until - now) / 1000));
  // In two halves, as it is read aloud.
  const half = Math.ceil(code.length / 2);
  return (
    <View style={styles.row}>
      <View style={styles.texts}>
        <Text variant="small">{label}</Text>
        <Text variant="subtitle" style={styles.code}>
          {`${code.slice(0, half)} ${code.slice(half)}`}
        </Text>
      </View>
      <View accessible accessibilityLabel={shared.ui.expiringCode.left(left)}>
        <Svg width={32} height={32} viewBox="0 0 32 32">
          <Circle cx={16} cy={16} r={RADIUS} stroke={colors.track} strokeWidth={4} fill="none" />
          <Circle
            cx={16}
            cy={16}
            r={RADIUS}
            stroke={app.base}
            strokeWidth={4}
            fill="none"
            strokeDasharray={ROUND}
            strokeDashoffset={ROUND * (1 - Math.min(1, left / period))}
            transform="rotate(-90 16 16)"
          />
        </Svg>
      </View>
      {onCopy ? (
        <IconButton icon={CopyIcon} label={copyLabel ?? shared.common.copy} onPress={onCopy} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 64,
    paddingLeft: 16,
    paddingRight: 4,
    paddingVertical: 8,
    borderRadius: radii.inner,
    backgroundColor: colors.mist,
  },
  texts: { flex: 1 },
  code: { fontVariant: ['tabular-nums'] },
});

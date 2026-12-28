import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { snap } from './slider-logic';
import { colors, TOUCH } from './tokens';

const KNOB = 28;

export function Slider({
  value,
  onChange,
  min,
  max,
  step = 1,
  label,
}: {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  label: string;
}) {
  const width = useSharedValue(0);
  const move = (x: number) => onChange(snap(min + (x / width.value) * (max - min), min, max, step));
  const seek = (x: number) => {
    'worklet';
    if (width.value > 0) scheduleOnRN(move, x);
  };
  const gesture = Gesture.Simultaneous(
    Gesture.Pan()
      .activeOffsetX([-4, 4])
      .onUpdate((event) => seek(event.x)),
    Gesture.Tap().onEnd((event) => seek(event.x)),
  );
  const share = `${((value - min) / (max - min || 1)) * 100}%` as const;
  return (
    <GestureDetector gesture={gesture}>
      <View
        style={styles.area}
        onLayout={(event) => {
          width.value = event.nativeEvent.layout.width;
        }}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min, max, now: value }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => {
          const delta = event.nativeEvent.actionName === 'increment' ? step : -step;
          onChange(snap(value + delta, min, max, step));
        }}
      >
        <View style={styles.track}>
          <View style={[styles.done, { width: share }]} />
        </View>
        <View style={[styles.knob, { left: share }]} />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  area: { height: TOUCH, justifyContent: 'center', marginHorizontal: KNOB / 2 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.track, overflow: 'hidden' },
  done: { height: 8, backgroundColor: colors.ink },
  knob: {
    position: 'absolute',
    width: KNOB,
    height: KNOB,
    marginLeft: -KNOB / 2,
    borderRadius: KNOB / 2,
    backgroundColor: colors.ink,
  },
});

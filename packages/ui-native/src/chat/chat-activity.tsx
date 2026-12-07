import { type ReactNode, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Text } from '../components/text';
import { CaretRight, Check, type Icon, WarningCircle } from '../icons';
import { radius, space, useTheme } from '../theme/theme';

export type ChatActivityProps = {
  /** What was done, in a few words ("Worked for 1m 32s"); "Working 5s" meanwhile. */
  title: string;
  /** Still going on: the title pulses and a spinner shows. */
  active?: boolean;
  /** What it is doing now ("Searched “weather in Lyon”"): under the title while it goes on, folded. */
  current?: string;
  /** Its `ChatActivityStep`s, shown once opened. */
  children: ReactNode;
};

/**
 * What an assistant did on its way to an answer (its reasoning, the tools it ran), folded into
 * one quiet line people open with a tap; while it goes on, what it is doing shows under it.
 */
export function ChatActivity({ title, active = false, current, children }: ChatActivityProps) {
  const { ink } = useTheme();
  const [open, setOpen] = useState(false);
  const turn = useSharedValue(0);
  const pulse = useSharedValue(1);

  useEffect(() => {
    turn.value = withTiming(open ? 90 : 0, { duration: 150 });
  }, [open, turn]);
  useEffect(() => {
    pulse.value = active ? withRepeat(withTiming(0.5, { duration: 900 }), -1, true) : withTiming(1);
  }, [active, pulse]);

  const caret = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  const fading = useAnimatedStyle(() => ({ opacity: pulse.value }));

  return (
    <View style={styles.activity}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((it) => !it)}
        hitSlop={8}
        style={styles.trigger}
      >
        {active ? <ActivityIndicator size="small" color={ink.mutedForeground} /> : null}
        <Animated.View style={[styles.title, fading]}>
          <Text variant="small" tone="muted" numberOfLines={1}>
            {title}
          </Text>
        </Animated.View>
        <Animated.View style={caret}>
          <CaretRight size={14} color={ink.mutedForeground} />
        </Animated.View>
      </Pressable>
      {active && current && !open ? (
        <View style={styles.current}>
          <Text variant="small" tone="muted" numberOfLines={1}>
            {current}
          </Text>
        </View>
      ) : null}
      {open ? <View style={[styles.steps, { borderColor: ink.border }]}>{children}</View> : null}
    </View>
  );
}

export type ChatActivityStepProps = {
  /** What kind of step it is: a globe for a search, a terminal for a command. */
  icon: Icon;
  /** What it did, on one line. */
  title: string;
  /** Running shows a spinner, failed a warning, done a check; none for a thought. */
  status?: 'running' | 'done' | 'failed';
  /** What came of it: a thought's text, a command's output, the sources found. */
  children?: ReactNode;
};

/** One step of a `ChatActivity`. */
export function ChatActivityStep({
  icon: IconComponent,
  title,
  status,
  children,
}: ChatActivityStepProps) {
  const theme = useTheme();
  const muted = theme.ink.mutedForeground;
  return (
    <View style={styles.step}>
      <View style={styles.stepLine}>
        <IconComponent size={16} color={muted} />
        <View style={styles.title}>
          <Text variant="small" numberOfLines={2}>
            {title}
          </Text>
        </View>
        {status === 'running' ? <ActivityIndicator size="small" color={muted} /> : null}
        {status === 'done' ? <Check size={14} color={muted} /> : null}
        {status === 'failed' ? (
          <WarningCircle size={14} color={theme.tone('danger').solid} />
        ) : null}
      </View>
      {children ? <View style={styles.stepBody}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  activity: { gap: space.sm },
  trigger: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  title: { flexShrink: 1, minWidth: 0 },
  current: { paddingLeft: 26 },
  steps: { borderLeftWidth: 1, paddingLeft: space.md, gap: 12 },
  step: { gap: space.sm, minWidth: 0 },
  stepLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  stepBody: { paddingLeft: space.lg, gap: space.sm, borderRadius: radius.sm },
});

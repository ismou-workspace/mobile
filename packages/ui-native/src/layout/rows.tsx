import { Children, isValidElement, type ReactNode, useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Text } from '../components/text';
import { CaretRight, type Icon } from '../icons';
import { MARK_RADIUS } from '../theme/design-tokens';
import { radius, space, useTheme } from '../theme/theme';

export type RowProps = {
  /** On the start side: a file's icon, an avatar. */
  media?: ReactNode;
  title: string;
  /** Under the title: its details, joined by dots, or a line of badges. */
  description?: ReactNode;
  /** On the end side: a menu button, a value. */
  trailing?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  accessibilityLabel?: string;
};

/** A row of a list (files, results): its picture, its name and details, its menu. */
export function Row({
  media,
  title,
  description,
  trailing,
  onPress,
  onLongPress,
  accessibilityLabel,
}: RowProps) {
  const { ink } = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: ink.accent }]}
    >
      {media}
      <View style={styles.text}>
        <Text variant="label" numberOfLines={1}>
          {title}
        </Text>
        {typeof description === 'string' ? (
          <Text variant="small" tone="muted" numberOfLines={1}>
            {description}
          </Text>
        ) : (
          description
        )}
      </View>
      {trailing}
    </Pressable>
  );
}

/** A grey shape pulsing where something will be, while it loads. */
export function Skeleton({
  width,
  height,
  round,
}: {
  width: number | `${number}%`;
  height: number;
  round?: number;
}) {
  const { ink } = useTheme();
  const opacity = useSharedValue(1);
  useEffect(() => {
    opacity.value = withRepeat(withTiming(0.45, { duration: 800 }), -1, true);
  }, [opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <Animated.View
      style={[
        { width, height, borderRadius: round ?? radius.sm, backgroundColor: ink.muted },
        style,
      ]}
    />
  );
}

/** A row while its list loads. */
export function RowSkeleton() {
  return (
    <View style={styles.row}>
      <Skeleton width={40} height={40} round={40 * MARK_RADIUS} />
      <View style={styles.text}>
        <Skeleton width="60%" height={14} />
        <Skeleton width="35%" height={12} />
      </View>
    </View>
  );
}

/** The name of a group of rows. */
export function SectionLabel({ children }: { children: string }) {
  return (
    <View style={styles.label}>
      <Text variant="smallLabel" tone="muted">
        {children}
      </Text>
    </View>
  );
}

/** Rows of settings, together on a muted card, under their label. */
export function SettingsGroup({ label, children }: { label?: string; children: ReactNode }) {
  const { ink } = useTheme();
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View>
      {label ? <SectionLabel>{label}</SectionLabel> : null}
      <View style={styles.groupRows}>
        {rows.map((row, index) => (
          <View key={row.key ?? index} style={{ backgroundColor: ink.muted }}>
            {row}
          </View>
        ))}
      </View>
    </View>
  );
}

export type SettingsRowProps = {
  icon?: Icon;
  title: string;
  description?: string;
  /** On the end side, muted: the setting's current value. */
  value?: string;
  /** On the end side, in place of the value: a switch, a badge. */
  trailing?: ReactNode;
  onPress?: () => void;
  /** Signs out, removes: its icon and title in danger. */
  destructive?: boolean;
};

/** A setting, or a place to go: its icon, its name and what it says; a caret when it opens something. */
export function SettingsRow({
  icon: IconComponent,
  title,
  description,
  value,
  trailing,
  onPress,
  destructive,
}: SettingsRowProps) {
  const theme = useTheme();
  const danger = theme.tone('danger').foreground;
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.setting, pressed && { backgroundColor: theme.ink.accent }]}
    >
      {IconComponent ? (
        <IconComponent size={22} color={destructive ? danger : theme.ink.mutedForeground} />
      ) : null}
      <View style={styles.text}>
        <Text variant="label" color={destructive ? danger : undefined}>
          {title}
        </Text>
        {description ? (
          <Text variant="small" tone="muted">
            {description}
          </Text>
        ) : null}
      </View>
      {trailing ??
        (value ? (
          <Text variant="small" tone="muted" numberOfLines={1}>
            {value}
          </Text>
        ) : null)}
      {onPress && !destructive ? <CaretRight size={18} color={theme.ink.mutedForeground} /> : null}
    </Pressable>
  );
}

export type EmptyStateProps = {
  icon: Icon;
  title: string;
  description?: string;
  action?: ReactNode;
};

/** Where a list would be: why there is nothing, and what to do about it. */
export function EmptyState({ icon: IconComponent, title, description, action }: EmptyStateProps) {
  const { primary } = useTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: primary.soft }]}>
        <IconComponent size={28} color={primary.foreground} />
      </View>
      <View style={styles.emptyText}>
        <Text variant="subheading" align="center">
          {title}
        </Text>
        {description ? (
          <Text variant="small" tone="muted" align="center">
            {description}
          </Text>
        ) : null}
      </View>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    paddingHorizontal: 12,
    paddingVertical: space.sm,
    borderRadius: radius.lg,
  },
  text: { flex: 1, minWidth: 0, gap: 2 },
  label: { paddingHorizontal: space.md, paddingBottom: space.sm },
  groupRows: { gap: 2, borderRadius: radius.xl, overflow: 'hidden' },
  setting: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 60,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  empty: { alignItems: 'center', gap: space.md, paddingHorizontal: space.xl, paddingVertical: 48 },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: { gap: space.xs, maxWidth: 300 },
});

import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { type Icon, Info } from '../icons';
import { radius, space, type Tone, useTheme } from '../theme/theme';
import { Text } from './text';

export type BadgeTone = 'neutral' | 'primary' | Tone;

/** A short word about a thing (Shared, Admin): a pill of a tint, its text in the tone. */
export function Badge({
  label,
  tone = 'neutral',
  icon: IconComponent,
}: {
  label: string;
  tone?: BadgeTone;
  icon?: Icon;
}) {
  const theme = useTheme();
  const shades = tone === 'neutral' ? null : tone === 'primary' ? theme.primary : theme.tone(tone);
  const ground = shades?.soft ?? theme.ink.secondary;
  const ink = shades?.foreground ?? theme.ink.secondaryForeground;
  return (
    <View style={[styles.badge, { backgroundColor: ground }]}>
      {IconComponent ? <IconComponent size={12} color={ink} weight="bold" /> : null}
      <Text variant="captionLabel" color={ink} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export type AlertProps = {
  tone?: 'neutral' | Tone;
  icon?: Icon;
  /** Spins in place of the icon: something under way (an upload). */
  busy?: boolean;
  title: string;
  description?: string;
  /** Under the text: what to do about it (try again). */
  action?: ReactNode;
};

/** A note in the flow of a screen: something under way, gone wrong, or good to know. */
export function Alert({
  tone = 'neutral',
  icon: IconComponent = Info,
  busy,
  title,
  description,
  action,
}: AlertProps) {
  const theme = useTheme();
  const shades = tone === 'neutral' ? null : theme.tone(tone);
  const ink = shades?.foreground ?? theme.ink.foreground;
  return (
    <View
      accessibilityRole={tone === 'danger' ? 'alert' : undefined}
      style={[styles.alert, { backgroundColor: shades?.soft ?? theme.ink.muted }]}
    >
      <View style={styles.alertIcon}>
        {busy ? (
          <ActivityIndicator size="small" color={ink} />
        ) : (
          <IconComponent size={20} color={shades?.solid ?? theme.ink.mutedForeground} />
        )}
      </View>
      <View style={styles.alertText}>
        <Text variant="smallLabel" color={ink}>
          {title}
        </Text>
        {description ? (
          <Text variant="small" color={shades ? ink : theme.ink.mutedForeground}>
            {description}
          </Text>
        ) : null}
        {action ? <View style={styles.alertAction}>{action}</View> : null}
      </View>
    </View>
  );
}

/** Something loads: a spinner in the primary, centred in what holds it. */
export function Spinner({ fill = false }: { fill?: boolean }) {
  const { primary } = useTheme();
  return (
    <View style={fill ? styles.fill : styles.spinner}>
      <ActivityIndicator color={primary.solid} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    alignSelf: 'flex-start',
    height: 22,
    paddingHorizontal: 8,
    borderRadius: radius.pill,
  },
  alert: {
    flexDirection: 'row',
    gap: 12,
    padding: space.md,
    borderRadius: radius.lg,
  },
  alertIcon: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  alertText: { flex: 1, gap: 2 },
  alertAction: { flexDirection: 'row', marginTop: space.sm },
  spinner: { padding: space.lg, alignItems: 'center' },
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});

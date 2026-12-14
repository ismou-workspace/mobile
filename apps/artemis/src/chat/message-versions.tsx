import type { ArtemisUIMessage } from '@ismou-workspace/artemis-contracts';
import { Text, useColors } from '@ismou-workspace/mobile-ui';
import { CaretLeftIcon, CaretRightIcon } from 'phosphor-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { useMessages } from '@/translations';

/** Where a message stands among its versions (edited, or written again). */
export function versionsOf(message: Pick<ArtemisUIMessage, 'id' | 'metadata'>) {
  const ids = message.metadata?.versionIds ?? [message.id];
  const position = Math.max(0, ids.indexOf(message.id));
  return {
    count: ids.length,
    index: position + 1,
    previous: ids[position - 1],
    next: ids[position + 1],
  };
}

/** "‹ 2/3 ›" under a message with other versions; nothing for one version. */
export function MessageVersions({
  message,
  align,
  disabled,
  onSelect,
}: {
  message: Pick<ArtemisUIMessage, 'id' | 'metadata'>;
  align: 'start' | 'end';
  disabled: boolean;
  onSelect: (messageId: string) => void;
}) {
  const colors = useColors();
  const t = useMessages().thread;
  const { count, index, previous, next } = versionsOf(message);
  if (count < 2) return null;
  return (
    <View style={[styles.picker, align === 'end' && styles.end]}>
      <Pressable
        onPress={() => previous && onSelect(previous)}
        disabled={disabled || !previous}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={t.previousVersion}
        style={[styles.button, (disabled || !previous) && styles.off]}
      >
        <CaretLeftIcon size={16} color={colors.muted} />
      </Pressable>
      <Text style={[styles.count, { color: colors.muted }]}>{t.version(index, count)}</Text>
      <Pressable
        onPress={() => next && onSelect(next)}
        disabled={disabled || !next}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={t.nextVersion}
        style={[styles.button, (disabled || !next) && styles.off]}
      >
        <CaretRightIcon size={16} color={colors.muted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  picker: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', marginTop: -4 },
  end: { alignSelf: 'flex-end' },
  button: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.35 },
  count: { fontSize: 12, fontVariant: ['tabular-nums'], minWidth: 28, textAlign: 'center' },
});

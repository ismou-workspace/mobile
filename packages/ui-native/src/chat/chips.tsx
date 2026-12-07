import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';
import { FileTypeIcon } from '../components/marks';
import { Text } from '../components/text';
import { messages } from '../i18n';
import { Globe, WarningCircle, X } from '../icons';
import { radius, space, useTheme } from '../theme/theme';

/** The site of an address, or the address when it isn't one. */
export function hostOf(address: string): string {
  try {
    return new URL(address).hostname.replace(/^www\./, '');
  } catch {
    return address;
  }
}

/** A page an answer cites: its site, a pill that opens it. */
export function SourceBadge({ url, title }: { url: string; title?: string }) {
  const { ink } = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={title ?? hostOf(url)}
      onPress={() => void Linking.openURL(url).catch(() => undefined)}
      style={({ pressed }) => [
        styles.source,
        { backgroundColor: pressed ? ink.accent : ink.muted },
      ]}
    >
      <Globe size={12} color={ink.mutedForeground} />
      <Text variant="captionLabel" tone="muted" numberOfLines={1}>
        {hostOf(url)}
      </Text>
    </Pressable>
  );
}

export type AttachmentChipProps = {
  name: string;
  contentType: string;
  /** Opens it. */
  onPress?: () => void;
  /** Takes it off the message being written. */
  onRemove?: () => void;
  /** Still uploading. */
  busy?: boolean;
  /** It could not be attached. */
  failed?: boolean;
};

/** A file attached to a message, or made by the assistant: its kind's icon and its name. */
export function AttachmentChip({
  name,
  contentType,
  onPress,
  onRemove,
  busy = false,
  failed = false,
}: AttachmentChipProps) {
  const theme = useTheme();
  const danger = theme.tone('danger');
  return (
    <View
      style={[
        styles.chip,
        { backgroundColor: failed ? danger.soft : theme.ink.card, borderColor: theme.ink.border },
      ]}
    >
      <Pressable
        accessibilityRole={onPress ? 'button' : undefined}
        disabled={!onPress}
        onPress={onPress}
        style={styles.chipBody}
      >
        {busy ? (
          <ActivityIndicator size="small" color={theme.primary.solid} />
        ) : failed ? (
          <WarningCircle size={20} color={danger.solid} />
        ) : (
          <FileTypeIcon contentType={contentType} name={name} size={20} />
        )}
        <View style={styles.name}>
          <Text variant="smallLabel" numberOfLines={1}>
            {name}
          </Text>
        </View>
      </Pressable>
      {onRemove ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={messages.chat.remove(name)}
          hitSlop={8}
          onPress={onRemove}
          style={styles.remove}
        >
          <X size={14} color={theme.ink.mutedForeground} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  source: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    borderRadius: radius.pill,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    maxWidth: 180,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    maxWidth: 240,
  },
  chipBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingLeft: 10,
    paddingRight: 12,
    paddingVertical: 6,
    flexShrink: 1,
  },
  name: { flexShrink: 1, minWidth: 0 },
  remove: { paddingRight: 10, paddingVertical: 6 },
});

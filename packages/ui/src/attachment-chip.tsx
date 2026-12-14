import { FileIcon, XIcon } from 'phosphor-react-native';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  type ImageSourcePropType,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from './text';
import { useColors } from './theme';

export interface AttachmentChipProps {
  name: string;
  /** Under the name, smaller: what it is ("Event"). */
  detail?: string;
  /** In place of the file icon: an app's mark, a type's icon. */
  icon?: ReactNode;
  /** A picture's own: the chip is then a square preview of it. */
  thumbnail?: ImageSourcePropType;
  uploading?: boolean;
  /** Refused (too large, failed): outlined in red. */
  invalid?: boolean;
  onPress?: () => void;
  /** Shows the remove button; its label is `removeLabel`. */
  onRemove?: () => void;
  removeLabel?: string;
}

/**
 * A file or an entity attached to a message: a picture as a square preview, anything else as a
 * card with its icon, its name and what it is. Removable while the message is written.
 */
export function AttachmentChip({
  name,
  detail,
  icon,
  thumbnail,
  uploading = false,
  invalid = false,
  onPress,
  onRemove,
  removeLabel,
}: AttachmentChipProps) {
  const colors = useColors();
  const outline = invalid ? colors.danger : colors.border;

  const remove = onRemove ? (
    <Pressable
      onPress={onRemove}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={removeLabel ?? name}
      style={
        thumbnail ? [styles.previewRemove, { backgroundColor: colors.background }] : styles.remove
      }
    >
      <XIcon size={14} color={thumbnail ? colors.text : colors.muted} />
    </Pressable>
  ) : null;

  if (thumbnail) {
    return (
      <Pressable
        onPress={onPress}
        disabled={!onPress}
        accessibilityLabel={name}
        style={[styles.preview, { borderColor: outline, backgroundColor: colors.surfaceStrong }]}
      >
        <Image source={thumbnail} style={styles.previewImage} />
        {uploading ? (
          <View style={styles.previewBusy}>
            <ActivityIndicator color="#ffffff" />
          </View>
        ) : null}
        {remove}
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityLabel={detail ? `${name}, ${detail}` : name}
      style={[styles.chip, { backgroundColor: colors.background, borderColor: outline }]}
    >
      <View style={[styles.icon, { backgroundColor: colors.surfaceStrong }]}>
        {uploading ? (
          <ActivityIndicator size="small" color={colors.muted} />
        ) : (
          (icon ?? <FileIcon size={16} color={colors.muted} />)
        )}
      </View>
      <View style={styles.texts}>
        <Text numberOfLines={1} style={styles.name}>
          {name}
        </Text>
        {detail ? (
          <Text numberOfLines={1} style={[styles.detail, { color: colors.muted }]}>
            {detail}
          </Text>
        ) : null}
      </View>
      {remove}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingLeft: 6,
    paddingRight: 8,
    paddingVertical: 6,
    maxWidth: 240,
  },
  icon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  texts: { flexShrink: 1 },
  name: { fontSize: 13, fontWeight: '500' },
  detail: { fontSize: 11 },
  remove: { paddingLeft: 4, paddingVertical: 2 },
  preview: {
    width: 64,
    height: 64,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  previewImage: { width: 64, height: 64 },
  previewBusy: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  previewRemove: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

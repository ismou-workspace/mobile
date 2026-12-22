import { appUrl, useEntityProviders, useEntityTypes } from '@ismou-workspace/app-client';
import type { ArtemisUIMessage, MessageEntity } from '@ismou-workspace/artemis-contracts';
import {
  attachedEntitiesOf,
  attachedFilesOf,
  type FilePart,
  textOf,
} from '@ismou-workspace/artemis-contracts/client';
import { entityTypeMessages } from '@ismou-workspace/contracts';
import { useAppImage } from '@ismou-workspace/mobile-platform';
import { AppLogo, AttachmentChip, Text, useColors } from '@ismou-workspace/mobile-ui';
import { useLocale } from '@ismou-workspace/translations/react';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useMessages } from '@/translations';
import { editTint } from './composer';

/** A file the person sent: a picture as its preview, anything else as a card. */
function SentFile({ file }: { file: FilePart }) {
  const image = file.mediaType.startsWith('image/');
  const thumbnail = useAppImage(image ? appUrl(file.url) : undefined);
  return <AttachmentChip name={file.filename ?? ''} thumbnail={thumbnail} />;
}

/** An entity sent with the message, as it was then: its title, its type, its app's icon. */
function SentEntity({ entity }: { entity: MessageEntity }) {
  const locale = useLocale();
  const type = useEntityTypes()?.get(entity.type);
  const provider = useEntityProviders()?.find(
    (entry) => entry.type === entity.type && entry.provider.id === entity.providerId,
  )?.provider;
  return (
    <AttachmentChip
      name={entity.title}
      detail={type ? entityTypeMessages(type, locale).name : undefined}
      icon={<AppLogo uri={provider?.iconUrl} name={entity.providerName} size={18} />}
    />
  );
}

/** Room under the bubble for the reaction's lower part (16px, as the web's pb-4). */
export const REACTION_ROOM = 16;
/** The reaction fades and grows in, quickly: no bounce, no wait. */
const REACTION_MS = 160;

/**
 * Artemis's reaction to a message: its emoji in a small pill like the bubbles (muted, padded twice
 * as wide as high), ringed in the screen's colour, a third over the bubble's bottom edge at its
 * start side. It fades in.
 */
function ReactionBadge({ emoji, label }: { emoji: string; label: string }) {
  const colors = useColors();
  const still = useReducedMotion();
  const progress = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) progress.value = withTiming(1, { duration: REACTION_MS });
  }, [still, progress]);
  const style = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: 0.85 + 0.15 * progress.value }],
  }));
  return (
    <Animated.View
      accessible
      accessibilityLabel={label}
      style={[
        styles.reaction,
        { backgroundColor: colors.surface, borderColor: colors.background },
        style,
      ]}
    >
      <Text style={styles.reactionEmoji}>{emoji}</Text>
    </Animated.View>
  );
}

/**
 * What the person wrote: their files and entities above the bubble, on the right like it. A long
 * press opens its options. The message being edited takes the edit's tint.
 */
export function PersonMessage({
  message,
  edited,
  reaction,
  onLongPress,
}: {
  message: ArtemisUIMessage;
  /** The emoji Artemis reacts with to it (its answer's `react` call). */
  reaction?: string;
  /** Being edited in the composer. */
  edited: boolean;
  onLongPress: () => void;
}) {
  const colors = useColors();
  const t = useMessages().thread;
  const text = textOf(message.parts);
  const files = attachedFilesOf(message.parts);
  const entities = attachedEntitiesOf(message.parts);

  return (
    <View style={styles.row}>
      {files.length > 0 || entities.length > 0 ? (
        <View style={styles.attachments}>
          {entities.map((entity) => (
            <SentEntity
              key={`${entity.type}:${entity.providerId}:${entity.ownerId}:${entity.id}`}
              entity={entity}
            />
          ))}
          {files.map((file) => (
            <SentFile key={file.url} file={file} />
          ))}
        </View>
      ) : null}
      {edited ? <Text style={[styles.editing, { color: colors.accent }]}>{t.editing}</Text> : null}
      {text ? (
        <View style={reaction ? styles.reacted : styles.bubbleWrap}>
          <Pressable
            onLongPress={onLongPress}
            delayLongPress={400}
            accessibilityHint={t.options}
            style={[
              styles.bubble,
              styles.fill,
              edited
                ? {
                    backgroundColor: editTint(colors.accent),
                    borderColor: colors.accent,
                    borderWidth: 1,
                  }
                : { backgroundColor: colors.user },
            ]}
          >
            <Text style={[styles.text, { color: edited ? colors.text : colors.onUser }]}>
              {text}
            </Text>
          </Pressable>
          {reaction ? <ReactionBadge emoji={reaction} label={t.reaction} /> : null}
        </View>
      ) : (
        <Pressable onLongPress={onLongPress} accessibilityHint={t.options} style={styles.handle} />
      )}
    </View>
  );
}

/**
 * A person's bubble of text, on the right like a message: what they sent while an answer is
 * written. Until the answer takes it in (`pending`), it is only outlined, dashed.
 */
export function PersonBubble({ text, pending = false }: { text: string; pending?: boolean }) {
  const colors = useColors();
  return (
    <View style={styles.row}>
      <View
        style={[
          styles.bubble,
          pending
            ? [styles.dashed, { borderColor: colors.muted }]
            : { backgroundColor: colors.user },
        ]}
      >
        <Text style={[styles.text, { color: pending ? colors.muted : colors.onUser }]}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'flex-end', gap: 6 },
  attachments: {
    maxWidth: '85%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 6,
  },
  editing: { fontSize: 12, fontWeight: '600', marginBottom: -2 },
  // A bubble is rounded-lg on every corner (22px, never past half its height: a one-line bubble is a
  // pill), its vertical padding half its horizontal one.
  bubble: { maxWidth: '85%', borderRadius: 22, paddingHorizontal: 16, paddingVertical: 8 },
  bubbleWrap: { maxWidth: '85%' },
  reacted: { maxWidth: '85%', paddingBottom: REACTION_ROOM },
  fill: { maxWidth: '100%' },
  reaction: {
    position: 'absolute',
    start: 12,
    bottom: 0,
    borderRadius: 999,
    borderWidth: 2,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  // text-sm, leading-none: the pill is 26px tall, a third of it over the bubble's bottom edge.
  reactionEmoji: { fontSize: 14, lineHeight: 14 },
  text: { fontSize: 16, lineHeight: 22 },
  handle: { width: 48, height: 8 },
  dashed: { borderWidth: 1, borderStyle: 'dashed' },
});

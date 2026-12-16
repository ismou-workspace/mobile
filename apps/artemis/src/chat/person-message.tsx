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
import { Pressable, StyleSheet, View } from 'react-native';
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

/**
 * What the person wrote: their files and entities above the bubble, on the right like it. A long
 * press opens its options. The message being edited takes the edit's tint.
 */
export function PersonMessage({
  message,
  edited,
  onLongPress,
}: {
  message: ArtemisUIMessage;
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
        <Pressable
          onLongPress={onLongPress}
          delayLongPress={400}
          accessibilityHint={t.options}
          style={[
            styles.bubble,
            edited
              ? {
                  backgroundColor: editTint(colors.accent),
                  borderColor: colors.accent,
                  borderWidth: 1,
                }
              : { backgroundColor: colors.user },
          ]}
        >
          <Text style={[styles.text, { color: edited ? colors.text : colors.onUser }]}>{text}</Text>
        </Pressable>
      ) : (
        <Pressable onLongPress={onLongPress} accessibilityHint={t.options} style={styles.handle} />
      )}
    </View>
  );
}

/**
 * A person's bubble of text, on the right like a message: what they sent while an answer is
 * written (in the answer, or pending until it takes it in: `muted`, in the surface's grey).
 */
export function PersonBubble({ text, muted = false }: { text: string; muted?: boolean }) {
  const colors = useColors();
  return (
    <View style={styles.row}>
      <View style={[styles.bubble, { backgroundColor: muted ? colors.surface : colors.user }]}>
        <Text style={[styles.text, { color: muted ? colors.muted : colors.onUser }]}>{text}</Text>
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
  bubble: { maxWidth: '85%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  text: { fontSize: 16, lineHeight: 22 },
  handle: { width: 48, height: 8 },
});

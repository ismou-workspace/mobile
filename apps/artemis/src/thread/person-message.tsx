import {
  type FilePart,
  fileIdOf,
  type ThreadEntry,
} from '@ismou-workspace/artemis-contracts/client';
import { AttachmentChip, colors, radii, Text } from '@ismou-workspace/mobile-ui';
import { ClockIcon } from 'phosphor-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { AnswerFile } from '@/answers/answer-file';
import { useMessages } from '@/translations';

type Entry<Kind extends ThreadEntry['kind']> = Extract<ThreadEntry, { kind: Kind }>;

function Attached({ part }: { part: FilePart }) {
  const id = fileIdOf(part.url);
  if (!id) return null;
  return <AnswerFile file={{ id, name: part.filename ?? id, contentType: part.mediaType }} />;
}

/** What the person attached: pictures, files, things of their apps. */
export function Attachments({ entry }: { entry: Entry<'attachments'> }) {
  return (
    <View style={styles.side}>
      {entry.files.map((part) => (
        <View key={part.url} style={styles.wide}>
          <Attached part={part} />
        </View>
      ))}
      {entry.entities.map((entity) => (
        <AttachmentChip
          key={`${entity.type}:${entity.providerId}:${entity.id}`}
          name={entity.title}
          detail={entity.providerName}
        />
      ))}
    </View>
  );
}

/** The person's bubble, in ink on the right; her reaction on its corner. */
export function PersonMessage({
  text,
  reaction,
  onLongPress,
}: {
  text: string;
  reaction: string | null;
  onLongPress?: () => void;
}) {
  const t = useMessages().message;
  return (
    <View style={styles.side}>
      {text ? (
        <Pressable
          onLongPress={onLongPress}
          accessibilityActions={[{ name: 'longpress', label: t.actions }]}
          onAccessibilityAction={onLongPress}
          style={styles.bubble}
        >
          <Text style={styles.text}>{text}</Text>
        </Pressable>
      ) : null}
      {reaction ? (
        <Text accessibilityLabel={`${t.reaction} ${reaction}`} style={styles.reaction}>
          {reaction}
        </Text>
      ) : null}
    </View>
  );
}

/** Sent while she answers: grey, with a clock, until her step ends. */
export function SteerMessage({ entry }: { entry: Entry<'steer'> }) {
  const t = useMessages().message;
  const files = entry.data.fileIds.length;
  return (
    <View style={styles.side}>
      {files > 0 ? <Text variant="small">{t.queuedFiles(files)}</Text> : null}
      {entry.data.text ? (
        <View style={[styles.bubble, entry.waiting && styles.waiting]}>
          <Text style={entry.waiting ? undefined : styles.text}>{entry.data.text}</Text>
        </View>
      ) : null}
      {entry.waiting ? (
        <View style={styles.clock}>
          <ClockIcon size={14} color={colors.grey} />
          <Text variant="small">{t.queued}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  side: { alignItems: 'flex-end', gap: 4 },
  wide: { width: '80%', alignItems: 'flex-end' },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radii.inner,
    backgroundColor: colors.ink,
  },
  waiting: { backgroundColor: colors.mistDeep },
  text: { color: colors.white },
  reaction: { marginTop: -10, marginRight: 8 },
  clock: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});

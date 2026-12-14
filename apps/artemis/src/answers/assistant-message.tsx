import {
  type ArtemisUIMessage,
  isToolPart,
  TOOL_NAMES,
  toolNameOf,
} from '@ismou-workspace/artemis-contracts';
import {
  confirmationsOf,
  describeToolStep,
  filesOf,
  segmentsOf,
  sourcesOf,
  toolStatusOf,
} from '@ismou-workspace/artemis-contracts/client';
import { Text, useColors } from '@ismou-workspace/mobile-ui';
import { WarningCircleIcon } from 'phosphor-react-native';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useMessages } from '@/translations';
import { AnswerActivity } from './answer-activity';
import { AnswerFileCard } from './answer-file';
import { AnswerMarkdown } from './answer-markdown';
import { ChangeConfirmation } from './change-confirmation';
import { ImageGeneration } from './image-generation';

/** How long a press holds before the answer's actions open. */
const LONG_PRESS_MS = 400;

/**
 * An answer's content, as the conversation keeps it or as it streams: its activity line and
 * steps, its text (Markdown, code), sources, the files Claude made, the visual blocks, the
 * changes to confirm, and how it ended (stopped, failed). Its actions (copy, write again,
 * versions) are the chat's, below it.
 */
export function AssistantMessage({
  conversationId,
  message,
  onLongPress,
}: {
  /** The conversation it is in: the changes it asks to confirm are answered there. */
  conversationId: string;
  message: ArtemisUIMessage;
  /** The last message of the conversation. */
  latest: boolean;
  /** A long press on the answer: the chat opens its sheet of actions. */
  onLongPress: () => void;
}) {
  const colors = useColors();
  const t = useMessages().chat;
  const { parts, metadata } = message;
  const status = metadata?.status;
  const running = status === 'running';
  const segments = useMemo(() => segmentsOf(parts), [parts]);
  const sources = useMemo(() => sourcesOf(parts), [parts]);
  const files = useMemo(() => filesOf(parts), [parts]);
  const confirmations = running ? confirmationsOf(parts) : [];
  // A picture being drawn: its frame shows until it comes.
  const drawing = running
    ? parts.find(
        (part) =>
          isToolPart(part) &&
          toolNameOf(part) === TOOL_NAMES.generateImage &&
          toolStatusOf(part) === 'running',
      )
    : undefined;

  return (
    <Pressable onLongPress={onLongPress} delayLongPress={LONG_PRESS_MS} style={styles.message}>
      {segments.length === 0 && running ? (
        <AnswerActivity parts={[]} active startedAt={metadata?.createdAt} />
      ) : null}
      {segments.map((segment, index) => {
        const last = index === segments.length - 1;
        return segment.kind === 'activity' ? (
          <AnswerActivity
            key={segment.start}
            parts={segment.parts}
            active={running && last}
            startedAt={index === 0 ? metadata?.createdAt : undefined}
          />
        ) : (
          <AnswerMarkdown
            key={segment.start}
            text={segment.text}
            sources={sources}
            files={files}
            streaming={running && last}
            onLongPress={onLongPress}
          />
        );
      })}
      {drawing && isToolPart(drawing) ? (
        <ImageGeneration label={describeToolStep(drawing, t.tools, (type) => type).title} />
      ) : null}
      {confirmations.map((wait) => (
        <ChangeConfirmation key={wait.id} conversationId={conversationId} wait={wait} />
      ))}
      {files.size > 0 ? (
        <View style={styles.files}>
          {[...files.values()].map((file) => (
            <AnswerFileCard key={file.id} file={file} onLongPress={onLongPress} />
          ))}
        </View>
      ) : null}
      {status === 'stopped' ? (
        <Text style={[styles.caption, { color: colors.muted }]}>{t.stopped}</Text>
      ) : null}
      {status === 'failed' ? (
        <View style={[styles.failure, { borderColor: colors.danger }]}>
          <WarningCircleIcon size={18} color={colors.danger} />
          <View style={styles.failureTexts}>
            <Text style={[styles.failureTitle, { color: colors.danger }]}>{t.answerFailed}</Text>
            <Text style={[styles.caption, { color: colors.muted }]}>
              {metadata?.error ?? t.unknownError}
            </Text>
          </View>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  message: { gap: 8 },
  files: { gap: 6 },
  caption: { fontSize: 13 },
  failure: {
    flexDirection: 'row',
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    padding: 14,
  },
  failureTexts: { flex: 1, gap: 2 },
  failureTitle: { fontSize: 14, fontWeight: '600' },
});

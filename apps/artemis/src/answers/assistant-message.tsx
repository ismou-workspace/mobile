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
  linkedFilesOf,
  segmentsOf,
  sourcesOf,
  toolStatusOf,
} from '@ismou-workspace/artemis-contracts/client';
import { Text, useColors } from '@ismou-workspace/mobile-ui';
import { WarningCircleIcon } from 'phosphor-react-native';
import { type ReactNode, useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { PersonBubble } from '@/chat/person-message';
import { useMessages } from '@/translations';
import { AnswerFileCard } from './answer-file';
import { answerItemsOf } from './answer-items';
import { AnswerMarkdown } from './answer-markdown';
import { ChangeConfirmation } from './change-confirmation';
import { ImageGeneration } from './image-generation';

/** How long a press holds before the answer's actions open. */
const LONG_PRESS_MS = 400;
/** The typing bubble's three dots: one pulse each, each a beat after the last. */
const DOT_PULSE_MS = 420;
const DOT_STEP_MS = 140;

/** A bubble of the assistant's text: a grey surface, one radius on every corner, most of the width. */
function ReplyBubble({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  const colors = useColors();
  // A bubble holding code has the width it may take: a sideways scroll has none of its own, and a
  // bubble sized by its content would have none either.
  return (
    <View style={[styles.reply, wide && styles.wide, { backgroundColor: colors.surface }]}>
      {children}
    </View>
  );
}

/** Three dots pulsing in turn: the text not written yet. */
function TypingDots({ label }: { label: string }) {
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label} style={styles.typing}>
      {[0, 1, 2].map((dot) => (
        <TypingDot
          key={dot}
          delayMs={dot * DOT_STEP_MS}
          color={colors.muted}
          still={reduceMotion}
        />
      ))}
    </View>
  );
}

function TypingDot({ delayMs, color, still }: { delayMs: number; color: string; still: boolean }) {
  const opacity = useSharedValue(0.3);
  useEffect(() => {
    if (still) return;
    opacity.value = withDelay(
      delayMs,
      withRepeat(
        withSequence(
          withTiming(1, { duration: DOT_PULSE_MS / 2 }),
          withTiming(0.3, { duration: DOT_PULSE_MS / 2 }),
        ),
        -1,
        false,
      ),
    );
  }, [opacity, delayMs, still]);
  const style = useAnimatedStyle(() => ({ opacity: still ? 0.6 : opacity.value }));
  return <Animated.View style={[styles.dot, { backgroundColor: color }, style]} />;
}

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
  const items = useMemo(() => answerItemsOf(segments, running), [segments, running]);
  const sources = useMemo(() => sourcesOf(parts), [parts]);
  const files = useMemo(() => filesOf(parts), [parts]);
  const linked = useMemo(() => linkedFilesOf(parts), [parts]);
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
      {items.map((item) => {
        // What the steps did is not drawn in the thread: the header's line says it, the typing bubble
        // trails the answer while it runs.
        if (item.kind === 'activity') return null;
        if (item.kind === 'steer') return <PersonBubble key={item.key} text={item.text} />;
        const { bubble } = item;
        if (bubble === null) {
          return (
            <ReplyBubble key={item.key}>
              <TypingDots label={t.activity.thinking} />
            </ReplyBubble>
          );
        }
        const markdown = (
          <AnswerMarkdown
            text={bubble.markdown}
            sources={sources}
            files={linked}
            streaming={running && !bubble.complete}
            onLongPress={onLongPress}
          />
        );
        // Cards (pictures found, products) are drawn as they are: a card has no bubble around it.
        if (bubble.kind === 'block' && bubble.block === 'card') {
          return <View key={item.key}>{markdown}</View>;
        }
        return (
          <ReplyBubble key={item.key} wide={bubble.markdown.includes('```')}>
            {markdown}
          </ReplyBubble>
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
  reply: {
    alignSelf: 'flex-start',
    maxWidth: '80%',
    // rounded-lg on every corner, as the person's bubbles (capped at half the height).
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  wide: { width: '80%' },
  typing: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 20 },
  dot: { width: 7, height: 7, borderRadius: 4 },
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

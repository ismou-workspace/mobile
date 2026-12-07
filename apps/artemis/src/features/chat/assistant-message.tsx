import {
  type AssistantMessage,
  type AssistantPart,
  type ConversationFile,
  FILE_LINK_SCHEME,
  type Source,
} from '@ismou-workspace/artemis-contracts';
import {
  Alert,
  ArrowClockwise,
  AttachmentChip,
  ChatMessage,
  Check,
  Copy,
  Inline,
  Markdown,
  Mascot,
  MessageAction,
  MessageActions,
  PictureStrip,
  SourceBadge,
  Text,
  useCopy,
  WarningCircle,
} from '@ismou-workspace/mobile-ui';
import { useCallback, useMemo } from 'react';
import { useSourceOf } from '../../api/access';
import { fileContentPath } from '../../api/artemis';
import { texts } from '../../texts';
import { VISUAL_BLOCKS } from '../visuals/visual-blocks';
import { type ActivityPart, AnswerActivity } from './activity';
import { MessageVersions } from './message-versions';
import { useOpenFile } from './open-file';

const t = texts.chat;

/** A stretch of an answer: its steps folded together, or a text. */
type Segment =
  | { kind: 'activity'; start: number; parts: ActivityPart[] }
  | { kind: 'text'; start: number; text: string };

type TextPart = Extract<AssistantPart, { kind: 'text' }>;

/**
 * A text part as it reads, the pages it cites after it (before its closing spaces): links that
 * show as sources.
 */
function citedText({ text, sources }: TextPart): string {
  if (sources.length === 0) return text;
  const body = text.trimEnd();
  const links = sources.map((source) => ` [source](<${source.url}>)`).join('');
  return body + links + text.slice(body.length);
}

/** The answer's parts as it reads: consecutive steps together, consecutive texts together. */
function segmentsOf(parts: readonly AssistantPart[]): Segment[] {
  const segments: Segment[] = [];
  parts.forEach((part, start) => {
    const last = segments.at(-1);
    if (part.kind === 'text') {
      if (last?.kind === 'text') last.text += citedText(part);
      else segments.push({ kind: 'text', start, text: citedText(part) });
    } else if (last?.kind === 'activity') last.parts.push(part);
    else segments.push({ kind: 'activity', start, parts: [part] });
  });
  return segments;
}

/** The pages the answer found, read or cited, by address. */
function sourcesOf(parts: readonly AssistantPart[]): ReadonlyMap<string, Source> {
  return new Map(
    parts.flatMap((part) => {
      const sources =
        part.kind === 'text' ? part.sources : part.kind === 'tool' ? part.result?.sources : [];
      return (sources ?? []).map((source) => [source.url, source] as const);
    }),
  );
}

/** The files the answer's tools made, by name: the last made of a name is the one it means. */
function filesOf(parts: readonly AssistantPart[]): ReadonlyMap<string, ConversationFile> {
  return new Map(
    parts.flatMap((part) =>
      part.kind === 'tool' && part.result
        ? part.result.files.map((file) => [file.name, file] as const)
        : [],
    ),
  );
}

/** What an answer said to the person: its texts. */
function answerText(parts: readonly AssistantPart[]): string {
  return parts
    .flatMap((part) => (part.kind === 'text' ? [part.text] : []))
    .join('\n\n')
    .trim();
}

/** The name a link of the answer gives a file it made (`artemis-file:report.pdf`). */
function fileNameOf(url: string): string {
  const name = url.slice(FILE_LINK_SCHEME.length);
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

/** What the assistant wrote: Markdown with its visuals, its sources and its files. */
function AnswerMarkdown({
  text,
  sources,
  files,
  streaming,
}: {
  text: string;
  sources: ReadonlyMap<string, Source>;
  files: ReadonlyMap<string, ConversationFile>;
  streaming: boolean;
}) {
  const openFile = useOpenFile();
  const sourceOf = useSourceOf();
  const renderLink = useCallback(
    (href: string, label: string) => {
      if (href.startsWith(FILE_LINK_SCHEME)) {
        const file = files.get(fileNameOf(href));
        // Not kept yet (still being written): its words alone.
        if (!file) return label;
        return (
          <AttachmentChip
            name={file.name}
            contentType={file.contentType}
            onPress={() => openFile(file)}
          />
        );
      }
      const source = sources.get(href);
      return source ? (
        <SourceBadge url={source.url} title={source.title ?? undefined} />
      ) : undefined;
    },
    [files, sources, openFile],
  );
  /*
   * A picture the answer made is shown by its name, through Artemis; pictures of other sites are
   * dropped (they would tell those sites who reads the answer): the visuals show the web's.
   */
  const transformUrl = useCallback(
    (url: string, key: 'href' | 'src') => {
      if (key === 'href') return url;
      if (!url.startsWith(FILE_LINK_SCHEME)) return '';
      return files.get(fileNameOf(url))?.id ?? '';
    },
    [files],
  );
  const renderImage = useCallback(
    (fileId: string, alt: string) => {
      const file = [...files.values()].find((it) => it.id === fileId);
      const source = sourceOf(fileContentPath(fileId));
      if (!file || !source) return null;
      return (
        <PictureStrip
          aspectRatio={1}
          pictures={[{ key: fileId, source, title: alt, onPress: () => openFile(file) }]}
        />
      );
    },
    [files, sourceOf, openFile],
  );
  return (
    <Markdown
      blocks={VISUAL_BLOCKS}
      renderLink={renderLink}
      transformUrl={transformUrl}
      renderImage={renderImage}
      streaming={streaming}
    >
      {text}
    </Markdown>
  );
}

export type AssistantMessageViewProps = {
  message: AssistantMessage;
  /** The parts to show: the message's, or those of the answer being written. */
  parts: readonly AssistantPart[];
  /** The last message of the conversation: the mascot beside it. */
  latest: boolean;
  /** Opened from the search: marked for a moment. */
  focused?: boolean;
  /** An answer is being written in the conversation: nothing may change meanwhile. */
  busy: boolean;
  onRetry: () => void;
  onSelectVersion: (messageId: string) => void;
};

/** An answer of the assistant: its steps, its texts and visuals, and what can be done with it. */
export function AssistantMessageView({
  message,
  parts,
  latest,
  focused = false,
  busy,
  onRetry,
  onSelectVersion,
}: AssistantMessageViewProps) {
  const { copied, copy } = useCopy();
  const openFile = useOpenFile();
  const running = message.status === 'running';
  const segments = useMemo(() => segmentsOf(parts), [parts]);
  const sources = useMemo(() => sourcesOf(parts), [parts]);
  const files = useMemo(() => filesOf(parts), [parts]);
  const text = answerText(parts);

  const footer = running ? null : (
    <MessageActions>
      {text ? (
        <MessageAction
          icon={copied ? Check : Copy}
          label={copied ? t.copied : t.copy}
          onPress={() => copy(text)}
        />
      ) : null}
      <MessageAction icon={ArrowClockwise} label={t.retry} disabled={busy} onPress={onRetry} />
      <MessageVersions message={message} disabled={busy} onSelect={onSelectVersion} />
    </MessageActions>
  );

  return (
    <ChatMessage author="assistant" footer={footer} highlighted={focused}>
      {latest && running ? <Mascot size={28} thinking /> : null}
      {segments.length === 0 && running ? (
        <AnswerActivity parts={[]} active startedAt={message.createdAt} />
      ) : null}
      {segments.map((segment, index) => {
        const last = index === segments.length - 1;
        return segment.kind === 'activity' ? (
          <AnswerActivity
            key={segment.start}
            parts={segment.parts}
            active={running && last}
            startedAt={index === 0 ? message.createdAt : undefined}
          />
        ) : (
          <AnswerMarkdown
            key={segment.start}
            text={segment.text}
            sources={sources}
            files={files}
            streaming={running && last}
          />
        );
      })}
      {files.size > 0 ? (
        <Inline gap="xs" wrap>
          {[...files.values()].map((file) => (
            <AttachmentChip
              key={file.id}
              name={file.name}
              contentType={file.contentType}
              onPress={() => openFile(file)}
            />
          ))}
        </Inline>
      ) : null}
      {message.status === 'stopped' ? (
        <Text variant="small" tone="muted">
          {t.stopped}
        </Text>
      ) : null}
      {message.status === 'failed' ? (
        <Alert
          tone="danger"
          icon={WarningCircle}
          title={t.answerFailed}
          description={message.error ?? t.unknownError}
        />
      ) : null}
    </ChatMessage>
  );
}

import { type AssistantPart, TOOL_NAMES } from '@ismou-workspace/artemis-contracts';
import {
  AttachmentChip,
  Brain,
  ChatActivity,
  ChatActivityStep,
  Code,
  CodeBlock,
  FileText,
  FolderPlus,
  Globe,
  hostOf,
  type Icon,
  Inline,
  Lightbulb,
  MagnifyingGlass,
  Markdown,
  NotePencil,
  PaintBrush,
  PencilSimpleLine,
  SourceBadge,
  TerminalWindow,
  Text,
  Wrench,
} from '@ismou-workspace/mobile-ui';
import { useEffect, useState } from 'react';
import { texts } from '../../texts';
import { isMemoryFolder, memoryFileName } from '../settings/memory-file-name';
import { useOpenFile } from './open-file';

/** What the assistant does on its way to its text: thinking, running tools. */
export type ActivityPart = Exclude<AssistantPart, { kind: 'text' }>;

type ToolPart = Extract<AssistantPart, { kind: 'tool' }>;
type ThinkingPart = Extract<AssistantPart, { kind: 'thinking' }>;

const t = texts.chat;

/** A text the tool was given, if it was given one. */
function inputText(part: ToolPart, key: string): string {
  const value = part.input[key];
  return typeof value === 'string' ? value : '';
}

/** A file of the code execution container, by its name. */
const baseName = (path: string) => path.split('/').filter(Boolean).at(-1) ?? path;

/** The icon and title of a tool step, by tool; the code or command it ran, shown whole. */
function describe(part: ToolPart): { icon: Icon; title: string; code?: string } {
  const tools = t.tools;
  switch (part.tool) {
    case TOOL_NAMES.webSearch:
      return { icon: MagnifyingGlass, title: tools.searched(inputText(part, 'query')) };
    case TOOL_NAMES.webFetch:
      return { icon: Globe, title: tools.read(hostOf(inputText(part, 'url'))) };
    case TOOL_NAMES.codeExecution:
      return { icon: Code, title: tools.ranCode, code: inputText(part, 'code') || undefined };
    case TOOL_NAMES.bash: {
      const command = inputText(part, 'command');
      return {
        icon: TerminalWindow,
        title: tools.ran(command.split('\n')[0] ?? ''),
        code: command.includes('\n') ? command : undefined,
      };
    }
    case TOOL_NAMES.textEditor: {
      const command = inputText(part, 'command');
      const name = baseName(inputText(part, 'path'));
      if (command === 'view') return { icon: FileText, title: tools.opened(name) };
      if (command === 'create') return { icon: PencilSimpleLine, title: tools.wrote(name) };
      return { icon: NotePencil, title: tools.edited(name) };
    }
    case TOOL_NAMES.memory: {
      const path = inputText(part, 'path');
      const name = memoryFileName(path);
      switch (inputText(part, 'command')) {
        case 'view':
          return {
            icon: Brain,
            title: isMemoryFolder(path) ? tools.memoryLooked : tools.memoryRead(name),
          };
        case 'delete':
          return { icon: Brain, title: tools.memoryForgot(name) };
        case 'rename':
          return {
            icon: Brain,
            title: tools.memoryRenamed(
              memoryFileName(inputText(part, 'old_path')),
              memoryFileName(inputText(part, 'new_path')),
            ),
          };
        default:
          return { icon: Brain, title: tools.memoryWrote(name) };
      }
    }
    case TOOL_NAMES.saveToProject:
      return {
        icon: FolderPlus,
        title: tools.savedToProject(inputText(part, 'name') || inputText(part, 'file')),
      };
    case TOOL_NAMES.generateImage:
      return {
        icon: PaintBrush,
        title: tools.drewImage(part.result?.files[0]?.name ?? inputText(part, 'name')),
      };
    default:
      return { icon: Wrench, title: tools.used(part.tool) };
  }
}

/** One tool the assistant ran: what it did, and what came of it. */
function ToolStep({ part }: { part: ToolPart }) {
  const openFile = useOpenFile();
  const { result } = part;
  const { icon, title, code } = describe(part);
  const failedWith = result?.exitCode || undefined;
  return (
    <ChatActivityStep icon={icon} title={title} status={part.status}>
      {code || result ? (
        <>
          {code ? <CodeBlock code={code} /> : null}
          {result && result.sources.length > 0 ? (
            <Inline gap="xs" wrap>
              {result.sources.map((source) => (
                <SourceBadge key={source.url} url={source.url} title={source.title ?? undefined} />
              ))}
            </Inline>
          ) : null}
          {result?.output ? <CodeBlock code={result.output} /> : null}
          {failedWith !== undefined ? (
            <Text variant="caption" tone="muted">
              {t.tools.exitCode(failedWith)}
            </Text>
          ) : null}
          {result?.error ? (
            <Text variant="caption" tone="muted">
              {result.error}
            </Text>
          ) : null}
          {result && result.files.length > 0 ? (
            <Inline gap="xs" wrap>
              {result.files.map((file) => (
                <AttachmentChip
                  key={file.id}
                  name={file.name}
                  contentType={file.contentType}
                  onPress={() => openFile(file)}
                />
              ))}
            </Inline>
          ) : null}
        </>
      ) : null}
    </ChatActivityStep>
  );
}

/** An instant as milliseconds; none for none. */
const timeOf = (instant: string | null | undefined) => (instant ? Date.parse(instant) : undefined);

/** Milliseconds as whole seconds, never below zero (clocks differ a little). */
const secondsOf = (milliseconds: number) => Math.max(0, Math.round(milliseconds / 1000));

/** The time now, every second while `live`. */
function useNow(live: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [live]);
  return now;
}

/** A thought's title: "Thinking 3s" while it goes on, "Thought for 4s" once it ended. */
function thoughtTitle(part: ThinkingPart, live: boolean, now: number): string {
  const a = t.activity;
  const start = timeOf(part.startedAt);
  const end = timeOf(part.endedAt);
  if (live && end === undefined) {
    return start === undefined ? a.thinking : a.thinkingFor(a.duration(secondsOf(now - start)));
  }
  if (start === undefined || end === undefined) return a.thought;
  return end - start < 1000 ? a.thoughtBriefly : a.thoughtFor(a.duration(secondsOf(end - start)));
}

/** The activity's line: "Working 12s" while it goes on; then what it did, and for how long. */
function activityTitle(
  parts: readonly ActivityPart[],
  active: boolean,
  duration: string | undefined,
  now: number,
): string {
  const a = t.activity;
  if (active) return duration === undefined ? a.working : a.workingFor(duration);
  const [only] = parts;
  if (parts.length === 1 && only?.kind === 'thinking') return thoughtTitle(only, false, now);
  const thinkingOnly = parts.length > 0 && parts.every((part) => part.kind === 'thinking');
  if (duration !== undefined) return thinkingOnly ? a.thoughtFor(duration) : a.workedFor(duration);
  return thinkingOnly ? a.thought : a.steps(parts.length);
}

/**
 * The steps the assistant took between two texts, folded into one line counting their time
 * ("Working 12s", then "Worked for 1m 32s"), what it is doing under it meanwhile.
 */
export function AnswerActivity({
  parts,
  active,
  startedAt,
}: {
  parts: readonly ActivityPart[];
  /** Still going on: the last thing the answer does yet. */
  active: boolean;
  /** When it began, before its first part: the answer's start, for its first activity. */
  startedAt?: string;
}) {
  const now = useNow(active);
  const start = timeOf(startedAt) ?? timeOf(parts[0]?.startedAt);
  const ends = parts.flatMap((part) => timeOf(part.endedAt ?? part.startedAt) ?? []);
  const end = active ? now : ends.length > 0 ? Math.max(...ends) : undefined;
  const duration =
    start === undefined || end === undefined
      ? undefined
      : t.activity.duration(secondsOf(end - start));
  const last = parts.at(-1);
  const current =
    last === undefined
      ? undefined
      : last.kind === 'thinking'
        ? thoughtTitle(last, active, now)
        : describe(last).title;

  return (
    <ChatActivity
      title={activityTitle(parts, active, duration, now)}
      active={active}
      current={current}
    >
      {parts.map((part, index) =>
        part.kind === 'thinking' ? (
          // Thoughts have no id: their place in the answer is theirs for good.
          <ChatActivityStep
            key={index}
            icon={Lightbulb}
            title={thoughtTitle(part, active && index === parts.length - 1, now)}
          >
            <Markdown tone="muted">{part.text}</Markdown>
          </ChatActivityStep>
        ) : (
          <ToolStep key={part.id} part={part} />
        ),
      )}
    </ChatActivity>
  );
}

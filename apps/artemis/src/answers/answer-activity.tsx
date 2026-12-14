import { partTiming } from '@ismou-workspace/artemis-contracts';
import {
  type ActivityPart,
  describeToolStep,
  type ReasoningPart,
  reachesEntities,
  useTypePlurals,
} from '@ismou-workspace/artemis-contracts/client';
import { Text, useColors } from '@ismou-workspace/mobile-ui';
import { useLocale } from '@ismou-workspace/translations/react';
import { CaretRightIcon } from 'phosphor-react-native';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useMessages } from '@/translations';
import type { ArtemisMessages } from '@/translations/en';
import { ThoughtStep, ToolStep } from './tool-step';

type ActivityMessages = ArtemisMessages['chat']['activity'];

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
function thoughtTitle(part: ReasoningPart, live: boolean, now: number, t: ActivityMessages) {
  const { startedAt, endedAt } = partTiming(part);
  const start = timeOf(startedAt);
  const end = timeOf(endedAt);
  if (live && end === undefined) {
    return start === undefined ? t.thinking : t.thinkingFor(t.duration(secondsOf(now - start)));
  }
  if (start === undefined || end === undefined) return t.thought;
  return end - start < 1000 ? t.thoughtBriefly : t.thoughtFor(t.duration(secondsOf(end - start)));
}

/**
 * An activity's line: "Working 12s" while it goes on; then "Thought for 4s" for thoughts only,
 * "Worked for 1m 32s" otherwise (by their count, for steps of older answers, not timed).
 */
function activityTitle(
  parts: readonly ActivityPart[],
  active: boolean,
  duration: string | undefined,
  now: number,
  t: ActivityMessages,
): string {
  if (active) return duration === undefined ? t.working : t.workingFor(duration);
  const [only] = parts;
  if (parts.length === 1 && only?.type === 'reasoning') return thoughtTitle(only, false, now, t);
  const thinkingOnly = parts.length > 0 && parts.every((part) => part.type === 'reasoning');
  if (duration !== undefined) return thinkingOnly ? t.thoughtFor(duration) : t.workedFor(duration);
  return thinkingOnly ? t.thought : t.steps(parts.length);
}

export interface AnswerActivityProps {
  parts: readonly ActivityPart[];
  /** Still going on: the last thing the answer does yet. */
  active: boolean;
  /** When it began, before its first part: the answer's start, for its first activity. */
  startedAt?: string;
}

/**
 * The steps the assistant took between two texts, folded into one quiet line counting their time
 * ("Working 12s", then "Worked for 1m 32s"), what it does meanwhile under it. Open, the steps sit
 * on a thin line, each opening on what came of it.
 */
export function AnswerActivity({ parts, active, startedAt }: AnswerActivityProps) {
  const colors = useColors();
  const messages = useMessages().chat;
  const t = messages.activity;
  const now = useNow(active);
  const plural = useTypePlurals(reachesEntities(parts), useLocale());
  const [open, setOpen] = useState(false);

  const start = timeOf(startedAt) ?? timeOf(parts[0] && partTiming(parts[0]).startedAt);
  const ends = parts.flatMap((part) => {
    const timing = partTiming(part);
    return timeOf(timing.endedAt ?? timing.startedAt) ?? [];
  });
  const end = active ? now : ends.length > 0 ? Math.max(...ends) : undefined;
  const duration =
    start === undefined || end === undefined ? undefined : t.duration(secondsOf(end - start));

  const title = activityTitle(parts, active, duration, now, t);
  const last = parts.at(-1);
  const current =
    last === undefined
      ? undefined
      : last.type === 'reasoning'
        ? thoughtTitle(last, active, now, t)
        : describeToolStep(last, messages.tools, plural).title;

  return (
    <View style={styles.root}>
      <Pressable
        onPress={() => setOpen((value) => !value)}
        disabled={parts.length === 0}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={styles.trigger}
      >
        <View style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }}>
          <CaretRightIcon size={14} color={colors.muted} />
        </View>
        <Text style={[styles.title, { color: colors.muted }]}>{title}</Text>
      </Pressable>
      {!open && active && current ? (
        <Text numberOfLines={1} style={[styles.current, { color: colors.muted }]}>
          {current}
        </Text>
      ) : null}
      {open ? (
        <View style={[styles.timeline, { borderLeftColor: colors.border }]}>
          {parts.map((part, index) =>
            part.type === 'reasoning' ? (
              <ThoughtStep
                // Thoughts have no id: their place in the answer is theirs for good.
                key={index}
                title={thoughtTitle(part, active && index === parts.length - 1, now, t)}
                text={part.text}
              />
            ) : (
              <ToolStep key={part.toolCallId} part={part} plural={plural} />
            ),
          )}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 4 },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  title: { fontSize: 14, fontVariant: ['tabular-nums'] },
  current: { fontSize: 13, paddingLeft: 18 },
  timeline: {
    marginLeft: 6,
    paddingLeft: 14,
    paddingTop: 6,
    paddingBottom: 4,
    gap: 12,
    borderLeftWidth: StyleSheet.hairlineWidth,
  },
});

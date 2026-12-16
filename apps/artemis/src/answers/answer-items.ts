import {
  type AnswerBubble,
  answerBubbles,
  type Segment,
} from '@ismou-workspace/artemis-contracts/client';

/*
 * Ported from the web client (features/chat/answer-items.ts), with the steps kept in place: what an
 * answer shows, in the order it was written. Pure: it can move to the contracts client as is.
 */

export type AnswerItem =
  /** A stretch of steps, folded in one line; `last` when it is the answer's last one. */
  | {
      kind: 'activity';
      key: string;
      segment: Extract<Segment, { kind: 'activity' }>;
      first: boolean;
      last: boolean;
    }
  /** A bubble of the text (`bubble` none: the typing bubble, while it runs). */
  | { kind: 'reply'; key: string; bubble: AnswerBubble | null }
  /** What the person sent while it was written, as a person's bubble. */
  | { kind: 'steer'; key: string; text: string };

/**
 * The answer's segments as the chat shows them. A text followed by another segment (a step, a
 * steer) is complete: all its paragraphs are, even the last one. Only the final text of a running
 * answer may still be incomplete: its paragraphs show once a blank line ends them. While the
 * answer runs, a typing bubble trails the items.
 */
export function answerItemsOf(segments: readonly Segment[], running: boolean): AnswerItem[] {
  const last = segments.length - 1;
  let replies = 0;
  const items = segments.flatMap((segment, index): AnswerItem[] => {
    if (segment.kind === 'activity') {
      return [
        {
          kind: 'activity',
          key: `activity-${segment.start}`,
          segment,
          first: index === 0,
          last: index === last,
        },
      ];
    }
    if (segment.kind === 'steer') {
      const text = segment.data.text.trim();
      return text === '' ? [] : [{ kind: 'steer', key: `steer-${segment.start}`, text }];
    }
    const followed = index < last;
    return answerBubbles(segment.text)
      .filter((bubble) => !running || followed || bubble.complete)
      .map((bubble) => ({ kind: 'reply', key: `reply-${replies++}`, bubble }));
  });
  return running ? [...items, { kind: 'reply', key: `reply-${replies}`, bubble: null }] : items;
}
